-- Search by city, one spelling per city, and more place names.
--
-- 1. More place names (see 20261128200000_job_places.sql for the rules): countries the first list missed,
--    cities and regions that were left without a country, and "U.S." written with dots. A name that is also
--    a US or Canadian town (Lebanon, Jamaica, Kent, Surrey ...) is a 'town', so "Lebanon, NH" stays in the US.
-- 2. One spelling per city: a city that place_names knows by another name takes the usual one (Bangalore is
--    Bengaluru, Gurgaon is Gurugram), "Ann Arbor, MI" keeps only the city, and an empty city or a word that is no
--    place ("Remote", "EU") becomes null. A trigger keeps new rows the same.
-- 3. wilsy_search_jobs takes a 'city' filter (the job's city or one of its locations), and wilsy_job_facets
--    lists the cities that have at least 3 jobs, each with its country.
-- Apply: psql "$(heroku config:get DATABASE_URL -a wilsy-jobs-db)" -X -v ON_ERROR_STOP=1 -f <this file>

begin;

insert into wilsy_private.place_names (name, kind, country, country_code, city) values
-- [countries]
('tunisia','country','Tunisia','TN',null),('honduras','country','Honduras','HN',null),('senegal','country','Senegal','SN',null),
('bolivia','country','Bolivia','BO',null),('panama','country','Panama','PA',null),('nicaragua','country','Nicaragua','NI',null),
('iraq','country','Iraq','IQ',null),('venezuela','country','Venezuela','VE',null),('el salvador','country','El Salvador','SV',null),
('belize','country','Belize','BZ',null),('suriname','country','Suriname','SR',null),('paraguay','country','Paraguay','PY',null),
('guyana','country','Guyana','GY',null),('north macedonia','country','North Macedonia','MK',null),('macedonia','country','North Macedonia','MK',null),
('bosnia and herzegovina','country','Bosnia and Herzegovina','BA',null),('bosnia','country','Bosnia and Herzegovina','BA',null),
('moldova','country','Moldova','MD',null),('albania','country','Albania','AL',null),('azerbaijan','country','Azerbaijan','AZ',null),
('dominican republic','country','Dominican Republic','DO',null),('algeria','country','Algeria','DZ',null),('kyrgyzstan','country','Kyrgyzstan','KG',null),
('montenegro','country','Montenegro','ME',null),('uzbekistan','country','Uzbekistan','UZ',null),('turkmenistan','country','Turkmenistan','TM',null),
('tajikistan','country','Tajikistan','TJ',null),('cambodia','country','Cambodia','KH',null),('mauritius','country','Mauritius','MU',null),
('trinidad and tobago','country','Trinidad and Tobago','TT',null),('trinidad','country','Trinidad and Tobago','TT',null),
('uganda','country','Uganda','UG',null),('tanzania','country','Tanzania','TZ',null),('zimbabwe','country','Zimbabwe','ZW',null),
('zambia','country','Zambia','ZM',null),('mozambique','country','Mozambique','MZ',null),('cameroon','country','Cameroon','CM',null),
('ivory coast','country','Côte d''Ivoire','CI',null),('cote d ivoire','country','Côte d''Ivoire','CI',null),
('botswana','country','Botswana','BW',null),('namibia','country','Namibia','NA',null),('madagascar','country','Madagascar','MG',null),
('iran','country','Iran','IR',null),('afghanistan','country','Afghanistan','AF',null),('mongolia','country','Mongolia','MN',null),
('myanmar','country','Myanmar','MM',null),('belarus','country','Belarus','BY',null),('kosovo','country','Kosovo','XK',null),
('haiti','country','Haiti','HT',null),('bahamas','country','Bahamas','BS',null),('barbados','country','Barbados','BB',null),
('bermuda','country','Bermuda','BM',null),('cayman islands','country','Cayman Islands','KY',null),('maldives','country','Maldives','MV',null),
('bhutan','country','Bhutan','BT',null),('brunei','country','Brunei','BN',null),('fiji','country','Fiji','FJ',null),
('papua new guinea','country','Papua New Guinea','PG',null),('laos','country','Laos','LA',null),('libya','country','Libya','LY',null),
('sudan','country','Sudan','SD',null),('syria','country','Syria','SY',null),('yemen','country','Yemen','YE',null),
('palestine','country','Palestine','PS',null),('somalia','country','Somalia','SO',null),('malawi','country','Malawi','MW',null),
('liechtenstein','country','Liechtenstein','LI',null),('monaco','country','Monaco','MC',null),('andorra','country','Andorra','AD',null),
('san marino','country','San Marino','SM',null),('nederland','country','Netherlands','NL',null),
('u s','country','United States','US',null),('u s a','country','United States','US',null),
-- Countries that are also US towns: "Lebanon, NH", "Jamaica, NY", "Cuba, MO", "Angola, IN".
('lebanon','town','Lebanon','LB',null),('jamaica','town','Jamaica','JM',null),('cuba','town','Cuba','CU',null),('angola','town','Angola','AO',null),
-- "Panama City, FL" is in the US: the longer name hides the country inside it and loses to the state code.
('panama city','town','Panama','PA','Panama City'),
-- [cities]
('beirut','city','Lebanon','LB','Beirut'),('tunis','city','Tunisia','TN','Tunis'),('dakar','city','Senegal','SN','Dakar'),
('tegucigalpa','city','Honduras','HN','Tegucigalpa'),('san pedro sula','city','Honduras','HN','San Pedro Sula'),
('managua','city','Nicaragua','NI','Managua'),('caracas','city','Venezuela','VE','Caracas'),('san salvador','city','El Salvador','SV','San Salvador'),
('asuncion','city','Paraguay','PY','Asunción'),('paramaribo','city','Suriname','SR','Paramaribo'),('belize city','city','Belize','BZ','Belize City'),
('cochabamba','city','Bolivia','BO','Cochabamba'),('baghdad','city','Iraq','IQ','Baghdad'),('basra','city','Iraq','IQ','Basra'),('erbil','city','Iraq','IQ','Erbil'),
('espoo','city','Finland','FI','Espoo'),('tampere','city','Finland','FI','Tampere'),('oulu','city','Finland','FI','Oulu'),
('rabat','city','Morocco','MA','Rabat'),('casablanca','city','Morocco','MA','Casablanca'),
('nicosia','city','Cyprus','CY','Nicosia'),('limassol','city','Cyprus','CY','Limassol'),
('delft','city','Netherlands','NL','Delft'),('zwolle','city','Netherlands','NL','Zwolle'),('hengelo','city','Netherlands','NL','Hengelo'),
('apeldoorn','city','Netherlands','NL','Apeldoorn'),('breda','city','Netherlands','NL','Breda'),
('leuven','city','Belgium','BE','Leuven'),('ghent','city','Belgium','BE','Ghent'),('gent','city','Belgium','BE','Ghent'),
('aachen','city','Germany','DE','Aachen'),('bochum','city','Germany','DE','Bochum'),('bielefeld','city','Germany','DE','Bielefeld'),
('yokohama','city','Japan','JP','Yokohama'),('chengdu','city','China','CN','Chengdu'),('reykjavik','city','Iceland','IS','Reykjavík'),
('st gallen','city','Switzerland','CH','St. Gallen'),('sankt gallen','city','Switzerland','CH','St. Gallen'),
('king abdullah economic city','city','Saudi Arabia','SA','King Abdullah Economic City'),
('velizy villacoublay','city','France','FR','Vélizy-Villacoublay'),('orly','city','France','FR','Orly'),('aubervilliers','city','France','FR','Aubervilliers'),
('grenoble','city','France','FR','Grenoble'),('elancourt','city','France','FR','Élancourt'),
('valence','town','France','FR','Valence'),('brest','town','France','FR','Brest'),
('scotts valley','city','United States','US','Scotts Valley'),('tysons','city','United States','US','Tysons'),('tysons corner','city','United States','US','Tysons'),
('west lafayette','city','United States','US','West Lafayette'),('knoxville','city','United States','US','Knoxville'),
('san leandro','city','United States','US','San Leandro'),('mesa','town','United States','US','Mesa'),
('nizamabad','city','India','IN','Nizamabad'),('regina','city','Canada','CA','Regina'),('saskatoon','city','Canada','CA','Saskatoon'),('benguluru','city','India','IN','Bengaluru'),
-- [regions]
('telegana','region','India','IN',null),('northern virginia','region','United States','US',null),('northern va','region','United States','US',null),
('overijssel','region','Netherlands','NL',null),('gelderland','region','Netherlands','NL',null),('noord brabant','region','Netherlands','NL',null),
('north brabant','region','Netherlands','NL',null),('noord holland','region','Netherlands','NL',null),('north holland','region','Netherlands','NL',null),
('zuid holland','region','Netherlands','NL',null),('south holland','region','Netherlands','NL',null),('friesland','region','Netherlands','NL',null),
('flevoland','region','Netherlands','NL',null),
('yvelines','region','France','FR',null),('auvergne rhone alpes','region','France','FR',null),('hauts de seine','region','France','FR',null),
('occitanie','region','France','FR',null),('nouvelle aquitaine','region','France','FR',null),('grand est','region','France','FR',null),
('bretagne','region','France','FR',null),('brittany','region','France','FR',null),('normandie','region','France','FR',null),
('normandy','region','France','FR',null),('hauts de france','region','France','FR',null),('pays de la loire','region','France','FR',null),
('finistere','region','France','FR',null),('essonne','region','France','FR',null),('val de marne','region','France','FR',null),
('seine saint denis','region','France','FR',null),('bouches du rhone','region','France','FR',null),('alpes maritimes','region','France','FR',null),
('haute garonne','region','France','FR',null),('gironde','region','France','FR',null),
('west sussex','region','United Kingdom','GB',null),('east sussex','region','United Kingdom','GB',null),('greater london','region','United Kingdom','GB',null),
('greater manchester','region','United Kingdom','GB',null),('west midlands','region','United Kingdom','GB',null),('west yorkshire','region','United Kingdom','GB',null),
('south yorkshire','region','United Kingdom','GB',null),('north yorkshire','region','United Kingdom','GB',null),('merseyside','region','United Kingdom','GB',null),
('lancashire','region','United Kingdom','GB',null),('hertfordshire','region','United Kingdom','GB',null),('buckinghamshire','region','United Kingdom','GB',null),
('oxfordshire','region','United Kingdom','GB',null),('cambridgeshire','region','United Kingdom','GB',null),('gloucestershire','region','United Kingdom','GB',null),
('wiltshire','region','United Kingdom','GB',null),('warwickshire','region','United Kingdom','GB',null),('staffordshire','region','United Kingdom','GB',null),
('nottinghamshire','region','United Kingdom','GB',null),('leicestershire','region','United Kingdom','GB',null),('derbyshire','region','United Kingdom','GB',null),
('northamptonshire','region','United Kingdom','GB',null),('bedfordshire','region','United Kingdom','GB',null),
('worcestershire','region','United Kingdom','GB',null),('shropshire','region','United Kingdom','GB',null),('tyne and wear','region','United Kingdom','GB',null),
('county durham','region','United Kingdom','GB',null),('cumbria','region','United Kingdom','GB',null),

-- English counties that share a name with US or Canadian places ("Kent, WA", "Surrey, BC", "Lincolnshire, IL").
('kent','town','United Kingdom','GB',null),('surrey','town','United Kingdom','GB',null),('essex','town','United Kingdom','GB',null),
('norfolk','town','United Kingdom','GB',null),('suffolk','town','United Kingdom','GB',null),('devon','town','United Kingdom','GB',null),
('somerset','town','United Kingdom','GB',null),('cornwall','town','United Kingdom','GB',null),('cheshire','town','United Kingdom','GB',null),
('dorset','town','United Kingdom','GB',null),('berkshire','town','United Kingdom','GB',null),('hampshire','town','United Kingdom','GB',null),
('lincolnshire','town','United Kingdom','GB',null),('northumberland','town','United Kingdom','GB',null),
-- [codes] matched only as a whole part, in capitals
('TLV','code','Israel','IL','Tel Aviv')
on conflict (name) do nothing;

-- Names that are also US towns ("Holland, MI", "West Jordan, UT", "Berlin, CT", "Perth Amboy, NJ", "Ontario, CA")
-- are towns: a state code or a named country next to them decides, and alone they keep their country.
-- Manhattan and Brooklyn are not always New York (Manhattan, KS). NL is the Netherlands, Newfoundland and Nuevo
-- León, so it is no code; SK in job locations is Saskatchewan. TN stays Tennessee: Indian rows such as
-- "Chennai, TN, India" are decided by the city.
update wilsy_private.place_names set kind = 'town'
  where name in ('holland','poland','jordan','china','mexico','peru','berlin','hamburg','bern','warsaw','perth',
    'wellington','ottawa','halifax','ontario','new brunswick') and kind <> 'town';
delete from wilsy_private.place_names where name in ('manhattan', 'brooklyn', 'NL');
update wilsy_private.place_names set country = 'Canada', country_code = 'CA' where name = 'SK' and country <> 'Canada';

-- [city names] The usual spelling of a city (Bangalore is Bengaluru), checked against the country when one is
-- known, so London, Canada stays London. Empty becomes null; a city place_names does not know is kept as written.
-- Only the part before a comma is the city ("Ann Arbor, MI"), and words that are not places ("Remote", "EU")
-- are no city at all. (Arguments are not named city and country: in the query those would be place_names' columns.)
create or replace function wilsy_private.city_name(raw text, in_country text default null)
returns text language sql stable parallel safe set search_path to ''
as $$
  with given as (
    select nullif(btrim(split_part(raw, ',', 1)), '') as city
  ), folded as (
    select city, btrim(regexp_replace(
        translate(lower(city), 'áàâãäåāăąçćčéèêëēęíìîïīıñńóòôõöøōőúùûüūűýÿłśšşșżźžțğř', 'aaaaaaaaaccceeeeeeiiiiiinnoooooooouuuuuuyylsssszzztgr'),
        '[^a-z0-9]+', ' ', 'g')) as name
    from given
  )
  select case when f.name in ('remote', 'hybrid', 'eu', 'anywhere', 'worldwide', 'global', 'multiple', 'multiple locations',
      'various', 'various locations', 'n a', 'na', 'tbd', 'online', 'virtual', 'home', 'home based', 'wfh', 'distributed',
      'nationwide', 'onsite', 'on site', 'in office', 'office', 'headquarters', 'hq', 'any', 'all', 'other', 'unknown',
      'not specified', 'flexible')
    then null
    else coalesce((select n.city from wilsy_private.place_names n
        where n.name = f.name and n.kind in ('city', 'town') and n.city is not null
          and (in_country is null or n.country = in_country)
        limit 1), f.city) end
  from folded f
$$;

create or replace function wilsy_private.tidy_city()
returns trigger language plpgsql set search_path to ''
as $$
begin
  new.city := wilsy_private.city_name(new.city, new.country);
  return new;
end $$;

-- Named to run before the place triggers, so a city written as '' is null by the time they fill it in.
drop trigger if exists wilsy_city_tidy on public.jobs;
create trigger wilsy_city_tidy before insert or update of city, country on public.jobs
  for each row when (new.city is not null) execute function wilsy_private.tidy_city();
drop trigger if exists wilsy_city_tidy on public.job_locations;
create trigger wilsy_city_tidy before insert or update of city, country on public.job_locations
  for each row when (new.city is not null) execute function wilsy_private.tidy_city();

-- [search] As before, plus the city filter.
create or replace function public.wilsy_search_jobs(filters jsonb default '{}'::jsonb, page_size integer default 20, page_offset integer default 0)
returns jsonb language sql stable set search_path to ''
as $function$
with matched as materialized (
 select id from wilsy_private.wilsy_match_job_ids(filters->>'q') id
), featured as materialized (
 select id from wilsy_private.wilsy_featured_job_ids() id
), wanted as materialized (
 select wilsy_private.city_name(left(nullif(filters->>'city',''),120), nullif(filters->>'country','')) as city
), filtered as materialized (
 select j.id, j.posted_at, coalesce(j.first_seen_at,j.discovered_at) as seen_at, j.id in (select id from featured) as featured
 from public.wilsy_public_jobs j
 where (coalesce(filters->>'q','')='' or j.id in (select id from matched))
 and (coalesce(filters->>'id','')='' or j.id::text=filters->>'id')
 and (not (filters ? 'saved') or j.id::text in (select jsonb_array_elements_text(filters->'saved')))
 and (coalesce(filters->>'company','')='' or j.company=filters->>'company')
 and (coalesce(filters->>'country','')='' or j.country=filters->>'country'
   or exists(select 1 from public.job_locations l where l.job_id=j.id and l.country=filters->>'country'))
 and (coalesce(filters->>'city','')='' or j.city=(select city from wanted)
   or exists(select 1 from public.job_locations l where l.job_id=j.id and l.city=(select city from wanted)))
 and (coalesce(filters->>'mode','')='' or j.work_mode=filters->>'mode')
 and (coalesce(filters->>'type','')='' or j.job_type=filters->>'type')
 and (coalesce(filters->>'seniority','')='' or j.seniority_level=filters->>'seniority')
 and (coalesce(filters->>'stage','')='' or case filters->>'stage'
   when 'internship' then j.is_internship or j.job_type='internship'
   when 'fresher' then j.is_fresher when 'new-grad' then j.is_new_grad
   when 'apprenticeship' then j.is_apprenticeship else false end)
 and (coalesce(filters->>'role','')='' or j.category_slug=filters->>'role' or
   (lower(coalesce(j.role_family,'')||' '||j.title) ~ case filters->>'role'
     when 'software-engineering' then 'software|sde|full.?stack'
     when 'backend' then 'back.?end' when 'frontend' then 'front.?end'
     when 'ai-ml' then '(^|[^a-z])(ai|ml)([^a-z]|$)|machine learning|artificial intelligence'
     when 'genai' then 'genai|generative|llm|large language'
     when 'data' then 'data|analytics' when 'devops-cloud' then 'devops|cloud|site.?reliability|infrastructure'
     when 'cybersecurity' then 'cyber|security' when 'ece-core' then 'electrical|electronics|controls'
     when 'vlsi' then 'vlsi|asic|fpga|hardware.?verification|silicon'
     when 'embedded' then 'embedded|firmware' else 'a^' end))
 and (coalesce(filters->>'skill','')='' or exists(select 1 from unnest(coalesce(j.skills,'{}')||coalesce(j.tech_stack,'{}')) s where lower(s)=lower(filters->>'skill')))
 and (coalesce(filters->>'visa','')<>'yes' or j.visa_sponsorship is true)
 and (coalesce(filters->>'relocation','')<>'yes' or j.relocation_assistance is true)
 and (coalesce(filters->>'salary','')<>'yes' or j.salary_min is not null or j.salary_max is not null or nullif(j.salary_text,'') is not null)
 and (coalesce(filters->>'currency','')='' or j.salary_currency=filters->>'currency')
 and (coalesce(filters->>'period','')='' or public.wilsy_salary_period(j.salary_period,j.salary_text)=filters->>'period')
 and (coalesce(filters->>'minimum','')='' or
   (case when filters->>'display_currency'='INR' then
     case j.salary_currency when 'INR' then coalesce(j.salary_max,j.salary_min)
       when 'USD' then coalesce(j.salary_max,j.salary_min)*least(1000,greatest(0,(filters->>'inr_rate')::numeric)) end
    else case when j.salary_currency=filters->>'currency' then coalesce(j.salary_max,j.salary_min) end end
   >=least(1000000000,greatest(0,(filters->>'minimum')::numeric))
   and public.wilsy_salary_period(j.salary_period,j.salary_text)=filters->>'period'))
 and (coalesce(filters->>'experience','')='' or
   (j.experience_min is not null and j.experience_min <= (filters->>'experience')::numeric
   and (j.experience_max is null or j.experience_max >= (filters->>'experience')::numeric)))
 and (coalesce(filters->>'time','')='' or
   (j.posted_at is not null and j.posted_at<=now() and case filters->>'time'
    when 'hour' then j.posted_at>=now()-interval '1 hour' and coalesce(j.posted_at_precision,'unknown') not in ('unknown','date_only','date')
    when 'today' then (j.posted_at at time zone 'UTC')::date=(now() at time zone 'UTC')::date
    when 'week' then j.posted_at>=now()-interval '7 days' else false end))
), page as (
 select f.*, row_number() over (order by f.featured desc,
  case when filters->>'sort'='posted' then f.posted_at end desc nulls last, f.seen_at desc nulls last, f.id desc) as rank
 from filtered f order by rank
 limit least(50,greatest(1,page_size)) offset least(100000,greatest(0,page_offset))
)
select jsonb_build_object('jobs',coalesce((select jsonb_agg((to_jsonb(v)-'search_vector')||jsonb_build_object('is_featured',coalesce(v.is_featured,false) or p.featured) order by p.rank)
  from page p join public.wilsy_public_jobs v on v.id=p.id),'[]'::jsonb),
 'total',(select count(*) from filtered),'as_of',now());
$function$;

-- [facets] As before, plus 'cities': [{name, country}] for every city with at least 3 jobs, by country then name.
create or replace function public.wilsy_job_facets()
returns jsonb language sql stable set search_path to ''
as $function$
with visible as materialized (select id, company, work_mode, country, city, skills, tech_stack,
 seniority_level, last_verified_at, verified_at from public.wilsy_public_jobs)
select jsonb_build_object(
 'total',(select count(*) from visible),
 'companies_count',(select count(distinct company) from visible),
 'remote_count',(select count(*) from visible where work_mode='remote'),
 'latest_check',(select max(coalesce(last_verified_at,verified_at)) from visible),
 'companies',coalesce((select jsonb_agg(company order by company) from (select distinct company from visible) x),'[]'::jsonb),
 'countries',coalesce((select jsonb_agg(country order by country) from
  (select distinct country from visible where country is not null and country<>'Multiple'
   union select distinct l.country from public.job_locations l join visible j on j.id=l.job_id where l.country is not null) x),'[]'::jsonb),
 'cities',coalesce((select jsonb_agg(jsonb_build_object('name',city,'country',country) order by country, city) from
  (select city, country from (
     select city, country, id from visible where city is not null and country is not null and country<>'Multiple'
     union select l.city, l.country, l.job_id from public.job_locations l join visible j on j.id=l.job_id
       where l.city is not null and l.country is not null) c
   group by city, country having count(*)>=3) x),'[]'::jsonb),
 'skills',coalesce((select jsonb_agg(s order by s) from (select distinct unnest(coalesce(skills,'{}')||coalesce(tech_stack,'{}')) s from visible) x),'[]'::jsonb),
 'seniority',coalesce((select jsonb_agg(seniority_level order by seniority_level) from (select distinct seniority_level from visible where seniority_level is not null) x),'[]'::jsonb));
$function$;

commit;

-- [partner] Partner jobs fill their own city (see wilsy_partner_job_place); it gets the usual spelling too.
create or replace function wilsy_private.partner_job_place()
returns trigger language plpgsql set search_path to ''
as $$
begin
  if new.ats_platform = 'thejobcompany' then
    new.country := coalesce(new.country, 'India');
    new.country_code := coalesce(new.country_code, 'IN');
    if new.city is null or (tg_op = 'UPDATE' and new.location is distinct from old.location) then
      new.city := wilsy_private.city_name(wilsy_private.partner_city(new.location), new.country);
    end if;
  end if;
  return new;
end $$;

create or replace function wilsy_private.partner_job_location_place()
returns trigger language plpgsql set search_path to ''
as $$
begin
  if new.country is null and exists(select 1 from public.jobs where id = new.job_id and ats_platform = 'thejobcompany') then
    new.country := 'India';
    new.country_code := coalesce(new.country_code, 'IN');
    new.city := coalesce(new.city, wilsy_private.city_name(wilsy_private.partner_city(new.location_text), 'India'));
  end if;
  return new;
end $$;

-- [backfill] One spelling per city, then the rows still without a country read again with the new names.
set statement_timeout = 0;
update public.jobs set city = wilsy_private.city_name(city, country)
  where city is not null and city is distinct from wilsy_private.city_name(city, country);
update public.job_locations set city = wilsy_private.city_name(city, country)
  where city is not null and city is distinct from wilsy_private.city_name(city, country);

update public.jobs j set country = p.country, country_code = p.country_code, city = coalesce(j.city, p.city)
from (select s.id, x.country, x.country_code, x.city
      from public.jobs s cross join lateral wilsy_private.place_of(s.location) x
      where s.country is null and s.ats_platform is distinct from 'thejobcompany') p
where j.id = p.id;

update public.job_locations l set country = p.country, country_code = coalesce(l.country_code, p.country_code), city = coalesce(l.city, p.city)
from (select s.id, x.country, x.country_code, x.city
      from public.job_locations s cross join lateral wilsy_private.place_of(s.location_text) x
      where s.country is null
        and not exists (select 1 from public.jobs pj where pj.id = s.job_id and pj.ats_platform = 'thejobcompany')) p
where l.id = p.id;

-- Rows placed by a name that is now a town, read again: only where the country changes.
update public.jobs j set country = p.country, country_code = p.country_code,
  city = coalesce(p.city, wilsy_private.city_name(split_part(j.location, ',', 1), p.country))
from (select s.id, x.country, x.country_code, x.city
      from public.jobs s cross join lateral wilsy_private.place_of(s.location) x
      where s.ats_platform is distinct from 'thejobcompany'
        and s.location ~* '\m(holland|poland|jordan|china|mexico|peru|berlin|hamburg|bern|warsaw|perth|wellington|ottawa|halifax|ontario|new brunswick|manhattan|brooklyn)\M|(^|, )(NL|SK)(,|$)') p
where j.id = p.id and j.country is distinct from p.country;

update public.job_locations l set country = p.country, country_code = p.country_code,
  city = coalesce(p.city, wilsy_private.city_name(split_part(l.location_text, ',', 1), p.country))
from (select s.id, x.country, x.country_code, x.city
      from public.job_locations s cross join lateral wilsy_private.place_of(s.location_text) x
      where not exists (select 1 from public.jobs pj where pj.id = s.job_id and pj.ats_platform = 'thejobcompany')
        and s.location_text ~* '\m(holland|poland|jordan|china|mexico|peru|berlin|hamburg|bern|warsaw|perth|wellington|ottawa|halifax|ontario|new brunswick|manhattan|brooklyn)\M|(^|, )(NL|SK)(,|$)') p
where l.id = p.id and l.country is distinct from p.country;
