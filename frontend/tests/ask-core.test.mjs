import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAsk,foldWord} from '../js/ask-core.js';

const known={countries:['India','United States','United Kingdom','Canada','Germany'],
  cities:[{name:'Bengaluru',country:'India'},{name:'Hyderabad',country:'India'},{name:'London',country:'United Kingdom'},
    {name:'London',country:'Canada'},{name:'Mobile',country:'United States'},{name:'São Paulo',country:'Brazil'}],
  companies:['Zoho','Tata Consultancy Services'],usdRate:85};
const ask=text=>parseAsk(text,known);

test('Plain words become the search filters, and the rest stay keywords',()=>{
  assert.deepEqual(ask('remote python internships in Bangalore posted this week'),
    {filters:{stage:'internship',mode:'remote',time:'week',city:'Bengaluru',country:'India'},q:'python'});
  assert.deepEqual(ask('Data analyst jobs for freshers in Hyderabad, hybrid'),
    {filters:{stage:'fresher',mode:'hybrid',city:'Hyderabad',country:'India'},q:'Data analyst'});
  assert.deepEqual(ask('newest full-time roles with visa sponsorship and relocation'),
    {filters:{sort:'posted',type:'full_time',visa:'yes',relocation:'yes'},q:''});
  assert.deepEqual(ask('paid internship'),{filters:{stage:'internship',salary:'yes'},q:''});
  assert.deepEqual(ask('python'),{filters:{},q:'python'});
});

test('Pay is read only with a currency, a unit, a pay word or a period, and is kept in rupees',()=>{
  assert.deepEqual(ask('20k stipend internship').filters,{period:'month',minimum:'20000',stage:'internship'});
  assert.deepEqual(ask('6 LPA backend'),{filters:{period:'year',minimum:'600000'},q:'backend'});
  assert.deepEqual(ask('salary above 10 lakh per year').filters,{period:'year',minimum:'1000000'});
  assert.deepEqual(ask('₹50,000/month').filters,{period:'month',minimum:'50000'});
  assert.deepEqual(ask('$120k a year remote').filters,{period:'year',minimum:String(120000*85),mode:'remote'});
  assert.deepEqual(parseAsk('$120k a year',{}),{filters:{},q:'$120k year'},'No dollar amount without an exchange rate');
  assert.deepEqual(ask('python 3 top 10'),{filters:{},q:'python 3 top 10'});
});

test('Years of experience, with 0 years read as a fresher',()=>{
  assert.deepEqual(ask('3+ years experience java developer'),{filters:{experience:'3'},q:'java developer'});
  assert.deepEqual(ask('0 years experience').filters,{stage:'fresher'});
});

test('Places and companies are read only from the names the search knows',()=>{
  assert.deepEqual(ask('London'),{filters:{city:'London'},q:''},'A city in two countries leaves the country open');
  assert.deepEqual(ask('London, Canada').filters,{city:'London',country:'Canada'});
  assert.deepEqual(ask('sao paulo').filters,{city:'São Paulo',country:'Brazil'});
  assert.deepEqual(ask('jobs in Atlantis'),{filters:{},q:'Atlantis'});
  assert.deepEqual(ask('mobile developer'),{filters:{},q:'mobile developer'});
  assert.deepEqual(ask('jobs in Mobile').filters,{city:'Mobile',country:'United States'});
  assert.deepEqual(ask('React jobs in the US'),{filters:{country:'United States'},q:'React'});
  assert.deepEqual(ask('U.S. remote').filters,{country:'United States',mode:'remote'});
  assert.deepEqual(ask('tell us about python').filters,{});
  assert.deepEqual(ask('internships at Zoho').filters,{stage:'internship',company:'Zoho'});
  assert.deepEqual(ask('at tata consultancy services').filters,{company:'Tata Consultancy Services'});
  assert.deepEqual(ask('Zoho'),{filters:{},q:'Zoho'});
});

test('Search syntax stays as typed: quotes, -exclusions and a dangling "or"',()=>{
  assert.deepEqual(ask('"remote sensing" engineer -senior hybrid'),{filters:{mode:'hybrid'},q:'"remote sensing" engineer -senior'});
  assert.deepEqual(ask('remote or hybrid'),{filters:{mode:'remote'},q:''});
  assert.deepEqual(ask('react or vue remote'),{filters:{mode:'remote'},q:'react or vue'});
  assert.equal(foldWord('U.S.'),'us');assert.equal(foldWord('C++'),'c++');assert.equal(foldWord('"Data'),'data');
  assert.equal(foldWord('node.js'),'node.js');assert.equal(foldWord('Bengaluru,'),'bengaluru');
});

test('Review fixes: limits, ranges, bonds, lead words, business figures and "us"',()=>{
  assert.deepEqual(ask('python jobs under 30k'),{filters:{},q:'python'},'No minimum from an upper limit');
  assert.deepEqual(ask('less than 3 lpa').filters,{});
  assert.deepEqual(ask('salary 10k-20k per month').filters,{period:'month',minimum:'10000'});
  assert.deepEqual(ask('15 lpa+ python'),{filters:{period:'year',minimum:'1500000'},q:'python'});
  assert.deepEqual(ask('2 years bond contract roles').filters,{type:'contract'});
  assert.deepEqual(ask('minimum 2 years experience java'),{filters:{experience:'2'},q:'java'});
  assert.deepEqual(ask('5 years or more'),{filters:{experience:'5'},q:''});
  assert.deepEqual(ask('1,00,000 salary').filters,{period:'month',minimum:'100000'});
  assert.deepEqual(ask('10 lakh sales target').filters,{});
  assert.deepEqual(ask('help us').filters,{});
  assert.deepEqual(ask('u.s. remote').filters,{country:'United States',mode:'remote'});
  const slow=Date.now();for(const s of ['1'.repeat(199),'1,'.repeat(99),'1 '.repeat(99),'under 1 '.repeat(25),'1k-'.repeat(60)])ask(s);
  assert.ok(Date.now()-slow<500,'Long odd input is read quickly');
});

test('Second review: shift times, LPA with PM, age limits, vacancy counts and dotted degrees',()=>{
  assert.deepEqual(ask('night shift 9 pm').filters,{});
  assert.deepEqual(ask('12 LPA PM roles').filters,{period:'year',minimum:'1200000'});
  assert.deepEqual(ask('age under 30 years').filters,{});
  assert.deepEqual(ask('6 months internship').filters,{stage:'internship'});
  assert.deepEqual(ask('2 years diploma').filters,{});
  assert.deepEqual(ask('1 lakh vacancies').filters,{});
  assert.deepEqual(ask('B.E. freshers'),{filters:{stage:'fresher'},q:'B.E.'});
  assert.deepEqual(ask('python jobs 20k a month').filters,{period:'month',minimum:'20000'});
});
