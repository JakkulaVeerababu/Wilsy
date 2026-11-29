// Plain-words job search. "Remote python internships in Bengaluru posted this week, 20k a month" becomes the
// filters the job search already has (career stage, workplace, city, posting date, pay ...) and the words that
// are left become the keywords. Fixed rules that run in the browser: the text is not sent to any AI service.
// Words in quotes and words starting with "-" are search syntax and stay keywords.

const STOP=new Set(('a an the and any all some for in at near around based from within across with of on to by me my i im am '+
  'is are be find show search get give looking look want need please job jobs role roles opening openings position '+
  'positions vacancy vacancies opportunity opportunities hiring career careers work working available current '+
  'salary salaries stipend pay paying pays ctc package that which who').split(' '));
const COUNTRY_ALIASES={usa:'United States',us:'United States','united states of america':'United States',america:'United States',
  uk:'United Kingdom',britain:'United Kingdom','great britain':'United Kingdom',england:'United Kingdom',
  uae:'United Arab Emirates',emirates:'United Arab Emirates',holland:'Netherlands','the netherlands':'Netherlands',
  korea:'South Korea',deutschland:'Germany',bharat:'India'};
const CITY_ALIASES={bangalore:'Bengaluru',blr:'Bengaluru',gurgaon:'Gurugram',bombay:'Mumbai','new delhi':'Delhi',madras:'Chennai',
  calcutta:'Kolkata',trivandrum:'Thiruvananthapuram',cochin:'Kochi',mysore:'Mysuru',vizag:'Visakhapatnam',hyd:'Hyderabad',
  nyc:'New York','new york city':'New York',sf:'San Francisco','bay area':'San Francisco'};
const WORDS=new Set('mobile reading nice split orange surprise normal media bath sale deal energy commerce independence liberty draper'.split(' '));
const NOT_PAY=/^(?:targets?|turnover|revenue|sales|funding|valuation|business|quota|budget|loan|investment|profit|seats?|users?|customers?|downloads?)$/;
const NOT_PAY_AFTER=/^(?:vacanc(?:y|ies)|posts?|openings?|jobs?|positions?|employees?|staff|people|members?|followers?|subscribers?|views?|students?|candidates?|applicants?|applications?)$/;
const UNIT={k:1e3,thousand:1e3,l:1e5,lac:1e5,lacs:1e5,lakh:1e5,lakhs:1e5,lpa:1e5,cr:1e7,crore:1e7,crores:1e7};
const PERIOD={month:'month',mo:'month',monthly:'month',pm:'month',year:'year',yr:'year',annum:'year',annual:'year',
  annually:'year',yearly:'year',pa:'year','per annum':'year',lpa:'year',hour:'hour',hr:'hour',hourly:'hour',week:'week',weekly:'week',day:'day',daily:'day'};

// One word in lower case, accents removed, outer punctuation dropped ("U.S." is "us", "C++" stays "c++").
export function foldWord(word){
  let w=String(word||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/^["'“”‘’(\[{<]+|[,.;:!?"'“”‘’)\]}>]+$/g,'');
  if(/^([a-z]\.){1,3}[a-z]?$/.test(w+'.')||/^([a-z]\.)+[a-z]$/.test(w))w=w.replaceAll('.','');
  return w;
}
const foldName=name=>String(name||'').split(/\s+/).map(foldWord).filter(Boolean).join(' ');

// Each rule: a pattern over the folded words (one space between them) and the filters it sets.
const RULES=[
  [/ paid (?:internships?|interns?)(?= )/g,()=>({stage:'internship',salary:'yes'})],
  // Years of experience, not age, a bond or a contract length ("2 years bond").
  [/ (?:(?:at least|atleast|minimum|min|over|above|more than|around|about|experience|exp)(?: of)? )?(\d+(?:\.\d+)?)\+? ?(?:(?:-|to) ?\d+(?:\.\d+)?\+? ?)?(?:years?|yrs?|yoe)(?! (?:old|age|bond|contract|agreement|service|warranty|guarantee|program(?:me)?|courses?|degree|diploma|internships?|training|gap|break)(?= ))(?: of)?(?: (?:work )?(?:experience|exp))?(?: (?:and above|or more|plus|above))?(?= )/g,years],
  [/ (?:experience|exp)(?: of)? (\d+(?:\.\d+)?)\+? ?(?:years?|yrs?)(?= )/g,years],
  // An upper limit ("under 30k"): the search has only a minimum, so these words are read and set nothing.
  [/ (?:under|below|upto|up to|max|maximum|at most|atmost|less than|not more than|no more than) (?:₹|rs\.?|inr|\$|usd)? ?\d+(?:[.,]\d+)*(?: ?(?:k|thousand|lpa|lakhs?|lacs?|l|crores?|cr))?(?: ?(?:-|to) ?\d+(?:[.,]\d+)*)?(?: ?(?:k|thousand|lpa|lakhs?|lacs?|l|crores?|cr))?\+?(?: ?(?:\/|per|a|an|every) ?(?:month|mo|year|yr|annum|hour|hr|week|day)| (?:monthly|pm|yearly|annually|annual|pa|per annum|hourly|weekly|daily))?(?: (?:rupees|inr|usd|dollars))?(?: (?:salary|stipend|ctc|package|pay))?(?= )/g,()=>({})],
  [/ (?:(?:above|over|at least|atleast|minimum|min|more than|from|starting at|starting|around|about|approx|paying|pays|pay|salary|stipend|ctc|package|of|with) )*(₹|rs\.?|inr|\$|usd)? ?(\d+(?:[.,]\d+)*)(?: ?(?:k|thousand|lpa|lakhs?|lacs?|l|crores?|cr)(?= ?(?:-|to) ?\d))?(?: ?(?:-|to) ?\d+(?:[.,]\d+)*)? ?(k|thousand|lpa|lakhs?|lacs?|l|crores?|cr)?\+?(?: ?(?:\/|per|a|an|every) ?(month|mo|year|yr|annum|hour|hr|week|day)| (monthly|pm|yearly|annually|annual|pa|per annum|hourly|weekly|daily))?(?: (rupees|inr|usd|dollars))?((?: (?:salary|stipend|ctc|package|pay))?)(?= )/g,pay],
  [/ (?:internships?|interns?|summer internships?)(?= )/g,()=>({stage:'internship'})],
  [/ (?:freshers?|fresh graduates?|entry[ -]level|no experience|zero experience|graduate trainees?)(?= )/g,()=>({stage:'fresher'})],
  [/ (?:new[ -]grads?|new graduates?|recent graduates?|graduate program(?:me)?s?|campus (?:hiring|placements?|drives?))(?= )/g,()=>({stage:'new-grad'})],
  [/ (?:apprentices?|apprenticeships?)(?= )/g,()=>({stage:'apprenticeship'})],
  [/ (?:fully remote|100% remote|remote[ -]first|remote(?:ly)?|work from home|wfh|work from anywhere)(?= )/g,()=>({mode:'remote'})],
  [/ hybrid(?= )/g,()=>({mode:'hybrid'})],
  [/ (?:on[ -]?site|in[ -]office|work from office|wfo)(?= )/g,()=>({mode:'onsite'})],
  [/ (?:full[ -]?time|permanent)(?= )/g,()=>({type:'full_time'})],
  [/ (?:part[ -]?time)(?= )/g,()=>({type:'part_time'})],
  [/ (?:contract (?:roles?|jobs?|basis|positions?)|on contract|contractual|freelance|freelancer|c2c|contract[ -]to[ -]hire)(?= )/g,()=>({type:'contract'})],
  [/ (?:temporary|temp (?:roles?|jobs?))(?= )/g,()=>({type:'temporary'})],
  [/ (?:posted )?(?:in |within )?(?:the )?(?:last|past) (?:hour|60 minutes)(?= )/g,()=>({time:'hour'})],
  [/ (?:posted )?(?:today|(?:in |within )?(?:the )?(?:last|past) 24 hours)(?= )/g,()=>({time:'today'})],
  [/ (?:posted )?(?:this week|(?:in |within )?(?:the )?(?:last|past) (?:week|7 days)|recent|recently posted)(?= )/g,()=>({time:'week'})],
  [/ (?:newest|latest|most recent|newest first|latest first)(?= )/g,()=>({sort:'posted'})],
  [/ (?:visa sponsorship|sponsors? visas?|sponsoring visas?|visa sponsored|h-?1-?b(?: sponsorship)?)(?= )/g,()=>({visa:'yes'})],
  [/ (?:relocation(?: assistance| support| package)?|relocate)(?= )/g,()=>({relocation:'yes'})],
  [/ (?:with (?:salary|pay|stipend)|salary (?:disclosed|shown|listed|mentioned)|(?:shows?|disclosed) salary|salary|stipend)(?= )/g,()=>({salary:'yes'})],
];

// "0 years" is a fresher; otherwise the years of experience the person has. Not an age limit ("age under 30 years").
const NOT_YEARS_BEFORE=/^(?:age|aged|limit|under|below|upto|max|maximum|less|than)$/;
function years(m){
  if(NOT_YEARS_BEFORE.test(m.input.slice(0,m.index).trim().split(' ').at(-1)||''))return null;
  const n=Number(m[1]);return n===0?{stage:'fresher'}:{experience:String(Math.min(60,n))};
}

// Pay: an amount with a currency, a unit (k, lakh, LPA, crore), a pay word or a period; otherwise it is just a number.
function pay(m,{usdRate}={}){
  const [whole,currency='',number,unit='',per='',perWord='',after='',payWord='']=m;
  // A business figure, not pay: "10 lakh sales target", "turnover 5 cr".
  const near=[m.input.slice(0,m.index).trim().split(' ').at(-1),m.input.slice(m.index+whole.length).trim().split(' ')[0]];
  if(near.some(w=>NOT_PAY.test(w||''))||NOT_PAY_AFTER.test(near[1]||''))return null;
  const usd=currency==='$'||currency==='usd'||after==='usd'||after==='dollars';
  const money=currency||unit||per||perWord||after||payWord||/ (?:paying|pays|pay|salary|stipend|ctc|package)\b/.test(whole);
  if(!money)return null;
  // "9 pm" is a shift time, not "9 a month".
  if(perWord==='pm'&&!currency&&!unit&&!per&&!after&&!payWord&&/^(?:[1-9]|1[0-2])$/.test(number)&&!/ (?:paying|pays|pay|salary|stipend|ctc|package)\b/.test(whole))return null;
  let amount=Number(number.replace(/,/g,''))*(UNIT[unit]||1);
  if(!Number.isFinite(amount)||amount<=0)return null;
  let period=unit==='lpa'?'year':(PERIOD[per]||PERIOD[perWord]||(/ ctc\b/.test(whole)?'year':''));
  if(!period)period=UNIT[unit]>=1e5?'year':usd?(amount>=10000?'year':amount<500?'hour':'month'):(amount>=200000?'year':'month');
  if(usd){if(!(usdRate>0))return null;amount*=usdRate;}
  return {period,minimum:String(Math.min(1e9,Math.round(amount)))};
}

/**
 * Reads filters out of plain words.
 * @param {string} text what the person typed
 * @param {{countries?:string[],cities?:{name:string,country:string}[],companies?:string[],usdRate?:number}} known
 *   names the search can filter on (from the job facets); a place or company is only read when it is listed here
 * @returns {{filters:Object<string,string>,q:string}} the filters, and the words left as keywords
 */
export function parseAsk(text,{countries=[],cities=[],companies=[],usdRate}={}){
  const original=String(text||'').slice(0,200).split(/\s+/).filter(Boolean).slice(0,40);
  const words=original.map(foldWord);
  // Quoted phrases and -exclusions are search syntax: never read as filters.
  const kept=new Array(words.length).fill(false);let quoted=false;
  original.forEach((w,i)=>{const quotes=(w.match(/["“”]/g)||[]).length;if(quoted||quotes||/^-\S/.test(w))kept[i]=true;if(quotes%2)quoted=!quoted;});
  const used=new Array(words.length).fill(false),filters={};
  const set=values=>{for(const [k,v] of Object.entries(values))if(!(k in filters))filters[k]=v;};
  const line=()=>' '+words.map((w,i)=>used[i]||kept[i]||!w?'§'.repeat(Math.max(1,w.length)):w).join(' ')+' ';
  const tokensIn=(start,end,starts)=>starts.map((s,i)=>s>=start&&s<end?i:-1).filter(i=>i>=0);
  for(const [pattern,apply] of RULES){
    const joined=line(),starts=[];let at=1;for(const w of words){starts.push(at);at+=Math.max(1,w.length)+1;}
    for(const m of joined.matchAll(pattern)){
      const ids=tokensIn(m.index+1,m.index+m[0].length,starts);
      if(!ids.length||ids.some(i=>used[i]))continue;
      const values=apply(m,{usdRate});if(!values)continue;
      ids.forEach(i=>{used[i]=true;});set(values);
    }
  }
  // Places: the longest run of up to four free words that names a listed city or country.
  const cityList=cities.filter(c=>c&&typeof c.name==='string'&&typeof c.country==='string');
  const countryNames=new Map(countries.filter(c=>typeof c==='string').map(c=>[foldName(c),c]));
  for(const [alias,name] of Object.entries(COUNTRY_ALIASES))if([...countryNames.values()].includes(name)&&!countryNames.has(alias))countryNames.set(alias,name);
  const cityNames=new Map();
  for(const c of cityList){const key=foldName(c.name);cityNames.set(key,[...(cityNames.get(key)||[]),c]);}
  for(const [alias,name] of Object.entries(CITY_ALIASES)){const found=cityNames.get(foldName(name));if(found&&!cityNames.has(alias))cityNames.set(alias,found);}
  const free=(i,n)=>{for(let j=i;j<i+n;j++)if(j>=words.length||used[j]||kept[j]||!words[j])return false;return true;};
  const placeHits=[];
  for(let n=4;n>=1;n--)for(let i=0;i+n<=words.length;i++){
    if(!free(i,n))continue;
    const key=words.slice(i,i+n).join(' ');
    // "us" is a country only when written US or U.S., or after in/from/across; a city that is
    // also an everyday word ("mobile developer") only after in/near/at.
    if(key==='us'&&!(/^U\.?S\.?$/.test(original[i])||/^u\.s\.?$/i.test(original[i])||['in','from','across','within'].includes(words[i-1])))continue;
    if(WORDS.has(key)&&!['in','near','around','at'].includes(words[i-1]))continue;
    const city=cityNames.get(key),country=countryNames.get(key);
    if(city){placeHits.push({city});for(let j=i;j<i+n;j++)used[j]=true;}
    else if(country){placeHits.push({country});for(let j=i;j<i+n;j++)used[j]=true;}
  }
  const country=placeHits.find(h=>h.country)?.country;
  const city=placeHits.find(h=>h.city)?.city;
  if(city){
    const choice=city.find(c=>c.country===country)||city[0];
    set({city:choice.name});
    if(country)set({country});else if(new Set(city.map(c=>c.country)).size===1)set({country:choice.country});
  }else if(country)set({country});
  // A company only after "at": "internships at Zoho".
  const companyNames=new Map(companies.filter(c=>typeof c==='string').map(c=>[foldName(c),c]));
  for(let i=0;i<words.length;i++){
    if(words[i]!=='at'||used[i]||kept[i]||filters.company)continue;
    for(let n=Math.min(4,words.length-i-1);n>=1;n--){
      if(!free(i+1,n))continue;
      const name=companyNames.get(words.slice(i+1,i+1+n).join(' '));
      if(name){set({company:name});for(let j=i;j<=i+n;j++)used[j]=true;break;}
    }
  }
  if(filters.minimum)delete filters.salary; // a minimum already means the pay is stated
  // The words left, without a dangling "or" ("remote or hybrid" keeps only the first workplace).
  const rest=original.filter((w,i)=>!used[i]&&(kept[i]||(words[i]&&(!STOP.has(words[i])||/^(?:[A-Za-z]\.){2,}$/.test(w)))));
  const q=rest.filter((w,i)=>!(/^or$/i.test(w)&&(i===0||i===rest.length-1||/^or$/i.test(rest[i-1])))).join(' ');
  return {filters,q};
}
