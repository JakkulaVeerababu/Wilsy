-- Country and city for every job, read from its location text.
--
-- The job-board collectors store only the location text ("Bengaluru, KA, India", "San Francisco, CA",
-- "Remote - US"). Nothing turned that into a country, so on 28 Nov 2026 118,892 of 119,963 live jobs had none
-- and every country filter (India included) missed almost all of them.
--
-- place_of(location) reads the first place a location names. The text is split into segments at ";", "|",
-- " / ", " or " and " & ", and the first segment that names a known place wins. Inside it:
--   a country beats a city, a city beats a state or province, and those beat a two-letter code;
--   a code counts only as a whole comma or dash part in capitals ("Austin, TX", "Remote - US");
--   a "town" is a city name that also exists elsewhere (Dublin, Vienna, Melbourne...), so a code beats it:
--   "Vienna, VA" is in the United States, "Vienna" and "Vienna, AT" are in Austria;
--   a longer name hides a shorter one inside it ("New South Wales" is not Wales, "New Mexico" is not Mexico).
-- Codes used both ways in the data are left out ("IN" is Indiana as often as India); "IL" is Illinois and "DE"
-- Germany, as in the data. Triggers fill country, country_code and city for new and changed rows.
-- Applied on Heroku Postgres (the jobs database) with psql. Re-running it replaces the name list.

begin;

create table if not exists wilsy_private.place_names (
  name text primary key,
  kind text not null check (kind in ('country', 'city', 'region', 'code', 'town')),
  country text not null,
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  city text
);
comment on table wilsy_private.place_names is 'Place names for wilsy_private.place_of: lower case without accents, except codes (capitals, matched exactly).';

delete from wilsy_private.place_names;
insert into wilsy_private.place_names (name, kind, country, country_code, city) values
-- [1] Countries and their common names.
('india','country','India','IN',null),('bharat','country','India','IN',null),
('united states','country','United States','US',null),('united states of america','country','United States','US',null),
('usa','country','United States','US',null),('us','country','United States','US',null),
('united kingdom','country','United Kingdom','GB',null),('uk','country','United Kingdom','GB',null),('england','country','United Kingdom','GB',null),
('scotland','country','United Kingdom','GB',null),('wales','country','United Kingdom','GB',null),('great britain','country','United Kingdom','GB',null),
('britain','country','United Kingdom','GB',null),('northern ireland','country','United Kingdom','GB',null),
('canada','country','Canada','CA',null),('germany','country','Germany','DE',null),('deutschland','country','Germany','DE',null),
('france','country','France','FR',null),('netherlands','country','Netherlands','NL',null),('the netherlands','country','Netherlands','NL',null),
('holland','town','Netherlands','NL',null),('spain','country','Spain','ES',null),('espana','country','Spain','ES',null),
('portugal','country','Portugal','PT',null),('italy','country','Italy','IT',null),('italia','country','Italy','IT',null),
('ireland','country','Ireland','IE',null),('poland','town','Poland','PL',null),('polska','country','Poland','PL',null),
('switzerland','country','Switzerland','CH',null),('schweiz','country','Switzerland','CH',null),('suisse','country','Switzerland','CH',null),
('sweden','country','Sweden','SE',null),('norway','country','Norway','NO',null),('denmark','country','Denmark','DK',null),
('finland','country','Finland','FI',null),('belgium','country','Belgium','BE',null),('austria','country','Austria','AT',null),
('czech republic','country','Czechia','CZ',null),('czechia','country','Czechia','CZ',null),('romania','country','Romania','RO',null),
('hungary','country','Hungary','HU',null),('greece','country','Greece','GR',null),('ukraine','country','Ukraine','UA',null),
('serbia','country','Serbia','RS',null),('croatia','country','Croatia','HR',null),('bulgaria','country','Bulgaria','BG',null),
('lithuania','country','Lithuania','LT',null),('latvia','country','Latvia','LV',null),('estonia','country','Estonia','EE',null),
('slovakia','country','Slovakia','SK',null),('slovenia','country','Slovenia','SI',null),('luxembourg','country','Luxembourg','LU',null),
('iceland','country','Iceland','IS',null),('cyprus','country','Cyprus','CY',null),('malta','country','Malta','MT',null),
('turkey','country','Turkey','TR',null),('turkiye','country','Turkey','TR',null),('israel','country','Israel','IL',null),
('united arab emirates','country','United Arab Emirates','AE',null),('uae','country','United Arab Emirates','AE',null),
('saudi arabia','country','Saudi Arabia','SA',null),('ksa','country','Saudi Arabia','SA',null),('qatar','country','Qatar','QA',null),
('bahrain','country','Bahrain','BH',null),('kuwait','country','Kuwait','KW',null),('oman','country','Oman','OM',null),
('jordan','town','Jordan','JO',null),('egypt','country','Egypt','EG',null),('south africa','country','South Africa','ZA',null),
('nigeria','country','Nigeria','NG',null),('kenya','country','Kenya','KE',null),('morocco','country','Morocco','MA',null),
('ghana','country','Ghana','GH',null),('rwanda','country','Rwanda','RW',null),('ethiopia','country','Ethiopia','ET',null),
('singapore','country','Singapore','SG','Singapore'),('malaysia','country','Malaysia','MY',null),('indonesia','country','Indonesia','ID',null),
('philippines','country','Philippines','PH',null),('vietnam','country','Vietnam','VN',null),('viet nam','country','Vietnam','VN',null),
('thailand','country','Thailand','TH',null),('japan','country','Japan','JP',null),('south korea','country','South Korea','KR',null),
('korea','country','South Korea','KR',null),('republic of korea','country','South Korea','KR',null),('china','town','China','CN',null),
('hong kong','country','Hong Kong','HK','Hong Kong'),('taiwan','country','Taiwan','TW',null),('australia','country','Australia','AU',null),
('new zealand','country','New Zealand','NZ',null),('pakistan','country','Pakistan','PK',null),('bangladesh','country','Bangladesh','BD',null),
('sri lanka','country','Sri Lanka','LK',null),('nepal','country','Nepal','NP',null),('brazil','country','Brazil','BR',null),
('brasil','country','Brazil','BR',null),('mexico','town','Mexico','MX',null),('argentina','country','Argentina','AR',null),
('chile','country','Chile','CL',null),('colombia','country','Colombia','CO',null),('peru','town','Peru','PE',null),
('uruguay','country','Uruguay','UY',null),('costa rica','country','Costa Rica','CR',null),('guatemala','country','Guatemala','GT',null),
('ecuador','country','Ecuador','EC',null),('puerto rico','country','Puerto Rico','PR',null),('armenia','country','Armenia','AM',null),
('kazakhstan','country','Kazakhstan','KZ',null),
-- [2] Indian cities.
('bengaluru','city','India','IN','Bengaluru'),('bangalore','city','India','IN','Bengaluru'),('hyderabad','city','India','IN','Hyderabad'),
('secunderabad','city','India','IN','Hyderabad'),('pune','city','India','IN','Pune'),('chennai','city','India','IN','Chennai'),
('madras','city','India','IN','Chennai'),('mumbai','city','India','IN','Mumbai'),('bombay','city','India','IN','Mumbai'),
('navi mumbai','city','India','IN','Navi Mumbai'),('thane','city','India','IN','Thane'),('gurugram','city','India','IN','Gurugram'),
('gurgaon','city','India','IN','Gurugram'),('noida','city','India','IN','Noida'),('greater noida','city','India','IN','Greater Noida'),
('new delhi','city','India','IN','Delhi'),('delhi','city','India','IN','Delhi'),('delhi ncr','city','India','IN','Delhi'),
('ncr','city','India','IN','Delhi'),('faridabad','city','India','IN','Faridabad'),('ghaziabad','city','India','IN','Ghaziabad'),
('kolkata','city','India','IN','Kolkata'),('calcutta','city','India','IN','Kolkata'),('ahmedabad','city','India','IN','Ahmedabad'),
('gandhinagar','city','India','IN','Gandhinagar'),('kochi','city','India','IN','Kochi'),('cochin','city','India','IN','Kochi'),
('ernakulam','city','India','IN','Kochi'),('thiruvananthapuram','city','India','IN','Thiruvananthapuram'),
('trivandrum','city','India','IN','Thiruvananthapuram'),('coimbatore','city','India','IN','Coimbatore'),('jaipur','city','India','IN','Jaipur'),
('chandigarh','city','India','IN','Chandigarh'),('mohali','city','India','IN','Mohali'),('panchkula','city','India','IN','Panchkula'),
('indore','city','India','IN','Indore'),('mysuru','city','India','IN','Mysuru'),('mysore','city','India','IN','Mysuru'),
('visakhapatnam','city','India','IN','Visakhapatnam'),('vishakhapatnam','city','India','IN','Visakhapatnam'),('vizag','city','India','IN','Visakhapatnam'),
('bhubaneswar','city','India','IN','Bhubaneswar'),('bhubaneshwar','city','India','IN','Bhubaneswar'),('nagpur','city','India','IN','Nagpur'),
('lucknow','city','India','IN','Lucknow'),('mangaluru','city','India','IN','Mangaluru'),('mangalore','city','India','IN','Mangaluru'),
('udupi','city','India','IN','Udupi'),('manipal','city','India','IN','Manipal'),('vadodara','city','India','IN','Vadodara'),
('baroda','city','India','IN','Vadodara'),('surat','city','India','IN','Surat'),('nashik','city','India','IN','Nashik'),
('bhopal','city','India','IN','Bhopal'),('patna','city','India','IN','Patna'),('ranchi','city','India','IN','Ranchi'),
('dehradun','city','India','IN','Dehradun'),('guwahati','city','India','IN','Guwahati'),('vijayawada','city','India','IN','Vijayawada'),
('guntur','city','India','IN','Guntur'),('tirupati','city','India','IN','Tirupati'),('nellore','city','India','IN','Nellore'),
('warangal','city','India','IN','Warangal'),('madurai','city','India','IN','Madurai'),('tiruchirappalli','city','India','IN','Tiruchirappalli'),
('trichy','city','India','IN','Tiruchirappalli'),('vellore','city','India','IN','Vellore'),('hosur','city','India','IN','Hosur'),
('hubli','city','India','IN','Hubballi'),('hubballi','city','India','IN','Hubballi'),('belagavi','city','India','IN','Belagavi'),
('belgaum','city','India','IN','Belagavi'),('kanpur','city','India','IN','Kanpur'),('ludhiana','city','India','IN','Ludhiana'),
('amritsar','city','India','IN','Amritsar'),('varanasi','city','India','IN','Varanasi'),('agra','city','India','IN','Agra'),
('rajkot','city','India','IN','Rajkot'),('aurangabad','city','India','IN','Aurangabad'),('kozhikode','city','India','IN','Kozhikode'),
('calicut','city','India','IN','Kozhikode'),('udaipur','city','India','IN','Udaipur'),('jodhpur','city','India','IN','Jodhpur'),
('jammu','city','India','IN','Jammu'),('srinagar','city','India','IN','Srinagar'),('raipur','city','India','IN','Raipur'),
('jamshedpur','city','India','IN','Jamshedpur'),('panaji','city','India','IN','Panaji'),
-- [3] Indian states and union territories.
('karnataka','region','India','IN',null),('maharashtra','region','India','IN',null),('telangana','region','India','IN',null),
('tamil nadu','region','India','IN',null),('tamilnadu','region','India','IN',null),('kerala','region','India','IN',null),
('haryana','region','India','IN',null),('uttar pradesh','region','India','IN',null),('gujarat','region','India','IN',null),
('west bengal','region','India','IN',null),('andhra pradesh','region','India','IN',null),('rajasthan','region','India','IN',null),
('punjab','region','India','IN',null),('odisha','region','India','IN',null),('orissa','region','India','IN',null),
('madhya pradesh','region','India','IN',null),('bihar','region','India','IN',null),('jharkhand','region','India','IN',null),
('assam','region','India','IN',null),('goa','region','India','IN',null),('uttarakhand','region','India','IN',null),
('himachal pradesh','region','India','IN',null),('chhattisgarh','region','India','IN',null),('pan india','region','India','IN',null),
-- [4] United States cities.
('new york','city','United States','US','New York'),('new york city','city','United States','US','New York'),('nyc','city','United States','US','New York'),

('san francisco','city','United States','US','San Francisco'),('south san francisco','city','United States','US','South San Francisco'),
('sf','city','United States','US','San Francisco'),('bay area','city','United States','US','San Francisco'),('san jose','city','United States','US','San Jose'),
('palo alto','city','United States','US','Palo Alto'),('mountain view','city','United States','US','Mountain View'),('menlo park','city','United States','US','Menlo Park'),
('sunnyvale','city','United States','US','Sunnyvale'),('santa clara','city','United States','US','Santa Clara'),('redwood city','city','United States','US','Redwood City'),
('cupertino','city','United States','US','Cupertino'),('oakland','city','United States','US','Oakland'),('berkeley','city','United States','US','Berkeley'),
('emeryville','city','United States','US','Emeryville'),('san mateo','city','United States','US','San Mateo'),('foster city','city','United States','US','Foster City'),
('burlingame','city','United States','US','Burlingame'),('pleasanton','city','United States','US','Pleasanton'),('san ramon','city','United States','US','San Ramon'),
('walnut creek','city','United States','US','Walnut Creek'),('fremont','city','United States','US','Fremont'),('seattle','city','United States','US','Seattle'),
('bellevue','city','United States','US','Bellevue'),('redmond','city','United States','US','Redmond'),('kirkland','city','United States','US','Kirkland'),
('tacoma','city','United States','US','Tacoma'),('spokane','city','United States','US','Spokane'),('austin','city','United States','US','Austin'),
('round rock','city','United States','US','Round Rock'),('dallas','city','United States','US','Dallas'),('fort worth','city','United States','US','Fort Worth'),
('houston','city','United States','US','Houston'),('san antonio','city','United States','US','San Antonio'),('el paso','city','United States','US','El Paso'),
('plano','city','United States','US','Plano'),('frisco','city','United States','US','Frisco'),('richardson','city','United States','US','Richardson'),
('irving','city','United States','US','Irving'),('boston','city','United States','US','Boston'),('waltham','city','United States','US','Waltham'),
('somerville','city','United States','US','Somerville'),('framingham','city','United States','US','Framingham'),('chicago','city','United States','US','Chicago'),
('naperville','city','United States','US','Naperville'),('evanston','city','United States','US','Evanston'),('schaumburg','city','United States','US','Schaumburg'),
('los angeles','city','United States','US','Los Angeles'),('santa monica','city','United States','US','Santa Monica'),('culver city','city','United States','US','Culver City'),
('pasadena','city','United States','US','Pasadena'),('burbank','city','United States','US','Burbank'),('torrance','city','United States','US','Torrance'),
('irvine','city','United States','US','Irvine'),('costa mesa','city','United States','US','Costa Mesa'),('long beach','city','United States','US','Long Beach'),
('el segundo','city','United States','US','El Segundo'),('carlsbad','city','United States','US','Carlsbad'),('san diego','city','United States','US','San Diego'),
('denver','city','United States','US','Denver'),('boulder','city','United States','US','Boulder'),('atlanta','city','United States','US','Atlanta'),
('alpharetta','city','United States','US','Alpharetta'),('miami','city','United States','US','Miami'),('fort lauderdale','city','United States','US','Fort Lauderdale'),
('tampa','city','United States','US','Tampa'),('orlando','city','United States','US','Orlando'),('jacksonville','city','United States','US','Jacksonville'),
('washington dc','city','United States','US','Washington'),('district of columbia','city','United States','US','Washington'),
('philadelphia','city','United States','US','Philadelphia'),('pittsburgh','city','United States','US','Pittsburgh'),('phoenix','city','United States','US','Phoenix'),
('tempe','city','United States','US','Tempe'),('chandler','city','United States','US','Chandler'),('scottsdale','city','United States','US','Scottsdale'),
('tucson','city','United States','US','Tucson'),('salt lake city','city','United States','US','Salt Lake City'),('lehi','city','United States','US','Lehi'),
('provo','city','United States','US','Provo'),('draper','city','United States','US','Draper'),('south jordan','city','United States','US','South Jordan'),
('portland','city','United States','US','Portland'),('boise','city','United States','US','Boise'),('minneapolis','city','United States','US','Minneapolis'),
('detroit','city','United States','US','Detroit'),('ann arbor','city','United States','US','Ann Arbor'),('raleigh','city','United States','US','Raleigh'),
('durham','city','United States','US','Durham'),('charlotte','city','United States','US','Charlotte'),('nashville','city','United States','US','Nashville'),
('memphis','city','United States','US','Memphis'),('louisville','city','United States','US','Louisville'),('columbus','city','United States','US','Columbus'),
('cincinnati','city','United States','US','Cincinnati'),('cleveland','city','United States','US','Cleveland'),('st louis','city','United States','US','St. Louis'),
('saint louis','city','United States','US','St. Louis'),('kansas city','city','United States','US','Kansas City'),('omaha','city','United States','US','Omaha'),
('des moines','city','United States','US','Des Moines'),('milwaukee','city','United States','US','Milwaukee'),('madison','city','United States','US','Madison'),
('indianapolis','city','United States','US','Indianapolis'),('baltimore','city','United States','US','Baltimore'),('bethesda','city','United States','US','Bethesda'),
('rockville','city','United States','US','Rockville'),('arlington','city','United States','US','Arlington'),('reston','city','United States','US','Reston'),
('mclean','city','United States','US','McLean'),('herndon','city','United States','US','Herndon'),('huntsville','city','United States','US','Huntsville'),
('jersey city','city','United States','US','Jersey City'),('hoboken','city','United States','US','Hoboken'),('newark','city','United States','US','Newark'),
('princeton','city','United States','US','Princeton'),('stamford','city','United States','US','Stamford'),('new haven','city','United States','US','New Haven'),
('hartford','city','United States','US','Hartford'),('buffalo','city','United States','US','Buffalo'),('rochester','city','United States','US','Rochester'),
('syracuse','city','United States','US','Syracuse'),('las vegas','city','United States','US','Las Vegas'),('sacramento','city','United States','US','Sacramento'),
('new orleans','city','United States','US','New Orleans'),('oklahoma city','city','United States','US','Oklahoma City'),('honolulu','city','United States','US','Honolulu'),
('anchorage','city','United States','US','Anchorage'),('albuquerque','city','United States','US','Albuquerque'),('wilmington','city','United States','US','Wilmington'),
-- [5] United States states and regions.
('california','region','United States','US',null),('texas','region','United States','US',null),('florida','region','United States','US',null),
('washington','region','United States','US',null),('massachusetts','region','United States','US',null),('illinois','region','United States','US',null),
('colorado','region','United States','US',null),('virginia','region','United States','US',null),('north carolina','region','United States','US',null),
('south carolina','region','United States','US',null),('pennsylvania','region','United States','US',null),('new jersey','region','United States','US',null),
('ohio','region','United States','US',null),('michigan','region','United States','US',null),('arizona','region','United States','US',null),
('oregon','region','United States','US',null),('utah','region','United States','US',null),('minnesota','region','United States','US',null),
('maryland','region','United States','US',null),('tennessee','region','United States','US',null),('wisconsin','region','United States','US',null),
('missouri','region','United States','US',null),('indiana','region','United States','US',null),('connecticut','region','United States','US',null),
('kentucky','region','United States','US',null),('louisiana','region','United States','US',null),('alabama','region','United States','US',null),
('iowa','region','United States','US',null),('kansas','region','United States','US',null),('nevada','region','United States','US',null),
('idaho','region','United States','US',null),('nebraska','region','United States','US',null),('new mexico','region','United States','US',null),
('oklahoma','region','United States','US',null),('arkansas','region','United States','US',null),('mississippi','region','United States','US',null),
('delaware','region','United States','US',null),('rhode island','region','United States','US',null),('vermont','region','United States','US',null),
('new hampshire','region','United States','US',null),('maine','region','United States','US',null),('montana','region','United States','US',null),
('wyoming','region','United States','US',null),('alaska','region','United States','US',null),('hawaii','region','United States','US',null),
('south dakota','region','United States','US',null),('north dakota','region','United States','US',null),('west virginia','region','United States','US',null),
('georgia','region','United States','US',null),('new england','region','United States','US',null),
-- [6] Other cities. Towns are names also used elsewhere; a code or state next to them decides.
('london','town','United Kingdom','GB','London'),('manchester','town','United Kingdom','GB','Manchester'),('birmingham','town','United Kingdom','GB','Birmingham'),
('oxford','town','United Kingdom','GB','Oxford'),('bristol','town','United Kingdom','GB','Bristol'),('edinburgh','city','United Kingdom','GB','Edinburgh'),
('glasgow','city','United Kingdom','GB','Glasgow'),('leeds','city','United Kingdom','GB','Leeds'),('belfast','city','United Kingdom','GB','Belfast'),
('dublin','town','Ireland','IE','Dublin'),('cork','city','Ireland','IE','Cork'),('galway','city','Ireland','IE','Galway'),
('berlin','town','Germany','DE','Berlin'),('munich','city','Germany','DE','Munich'),('munchen','city','Germany','DE','Munich'),
('hamburg','town','Germany','DE','Hamburg'),('frankfurt','city','Germany','DE','Frankfurt'),('cologne','city','Germany','DE','Cologne'),
('koln','city','Germany','DE','Cologne'),('stuttgart','city','Germany','DE','Stuttgart'),('dusseldorf','city','Germany','DE','Dusseldorf'),
('hannover','city','Germany','DE','Hannover'),('leipzig','city','Germany','DE','Leipzig'),('dresden','city','Germany','DE','Dresden'),
('nuremberg','city','Germany','DE','Nuremberg'),('nurnberg','city','Germany','DE','Nuremberg'),('karlsruhe','city','Germany','DE','Karlsruhe'),
('darmstadt','city','Germany','DE','Darmstadt'),('braunschweig','city','Germany','DE','Braunschweig'),('bavaria','region','Germany','DE',null),
('bayern','region','Germany','DE',null),('paris','town','France','FR','Paris'),('lyon','city','France','FR','Lyon'),
('toulouse','city','France','FR','Toulouse'),('ile de france','region','France','FR',null),('amsterdam','city','Netherlands','NL','Amsterdam'),
('rotterdam','city','Netherlands','NL','Rotterdam'),('utrecht','city','Netherlands','NL','Utrecht'),('eindhoven','city','Netherlands','NL','Eindhoven'),
('the hague','city','Netherlands','NL','The Hague'),('den haag','city','Netherlands','NL','The Hague'),('madrid','city','Spain','ES','Madrid'),
('barcelona','city','Spain','ES','Barcelona'),('valencia','town','Spain','ES','Valencia'),('malaga','city','Spain','ES','Malaga'),
('seville','city','Spain','ES','Seville'),('sevilla','city','Spain','ES','Seville'),('lisbon','city','Portugal','PT','Lisbon'),
('lisboa','city','Portugal','PT','Lisbon'),('porto','city','Portugal','PT','Porto'),('milan','city','Italy','IT','Milan'),
('milano','city','Italy','IT','Milan'),('rome','town','Italy','IT','Rome'),('roma','city','Italy','IT','Rome'),
('turin','city','Italy','IT','Turin'),('torino','city','Italy','IT','Turin'),('bologna','city','Italy','IT','Bologna'),
('firenze','city','Italy','IT','Florence'),('zurich','city','Switzerland','CH','Zurich'),('geneva','town','Switzerland','CH','Geneva'),
('geneve','city','Switzerland','CH','Geneva'),('basel','city','Switzerland','CH','Basel'),('lausanne','city','Switzerland','CH','Lausanne'),
('bern','town','Switzerland','CH','Bern'),('zug','city','Switzerland','CH','Zug'),('stockholm','city','Sweden','SE','Stockholm'),
('gothenburg','city','Sweden','SE','Gothenburg'),('goteborg','city','Sweden','SE','Gothenburg'),('malmo','city','Sweden','SE','Malmo'),
('oslo','city','Norway','NO','Oslo'),('copenhagen','city','Denmark','DK','Copenhagen'),('kobenhavn','city','Denmark','DK','Copenhagen'),
('aarhus','city','Denmark','DK','Aarhus'),('helsinki','city','Finland','FI','Helsinki'),('brussels','city','Belgium','BE','Brussels'),
('bruxelles','city','Belgium','BE','Brussels'),('brussel','city','Belgium','BE','Brussels'),('antwerp','city','Belgium','BE','Antwerp'),
('vienna','town','Austria','AT','Vienna'),('wien','city','Austria','AT','Vienna'),('prague','city','Czechia','CZ','Prague'),
('praha','city','Czechia','CZ','Prague'),('brno','city','Czechia','CZ','Brno'),('warsaw','town','Poland','PL','Warsaw'),
('warszawa','city','Poland','PL','Warsaw'),('krakow','city','Poland','PL','Krakow'),('wroclaw','city','Poland','PL','Wroclaw'),
('gdansk','city','Poland','PL','Gdansk'),('poznan','city','Poland','PL','Poznan'),('lodz','city','Poland','PL','Lodz'),
('katowice','city','Poland','PL','Katowice'),('bucharest','city','Romania','RO','Bucharest'),('bucuresti','city','Romania','RO','Bucharest'),
('cluj','city','Romania','RO','Cluj-Napoca'),('cluj napoca','city','Romania','RO','Cluj-Napoca'),('iasi','city','Romania','RO','Iasi'),
('timisoara','city','Romania','RO','Timisoara'),('budapest','city','Hungary','HU','Budapest'),('athens','town','Greece','GR','Athens'),
('kyiv','city','Ukraine','UA','Kyiv'),('kiev','city','Ukraine','UA','Kyiv'),('lviv','city','Ukraine','UA','Lviv'),
('kharkiv','city','Ukraine','UA','Kharkiv'),('belgrade','city','Serbia','RS','Belgrade'),('novi sad','city','Serbia','RS','Novi Sad'),
('zagreb','city','Croatia','HR','Zagreb'),('sofia','city','Bulgaria','BG','Sofia'),('vilnius','city','Lithuania','LT','Vilnius'),
('kaunas','city','Lithuania','LT','Kaunas'),('riga','city','Latvia','LV','Riga'),('tallinn','city','Estonia','EE','Tallinn'),
('bratislava','city','Slovakia','SK','Bratislava'),('ljubljana','city','Slovenia','SI','Ljubljana'),('tbilisi','city','Georgia','GE','Tbilisi'),
('yerevan','city','Armenia','AM','Yerevan'),('almaty','city','Kazakhstan','KZ','Almaty'),('istanbul','city','Turkey','TR','Istanbul'),
('ankara','city','Turkey','TR','Ankara'),('tel aviv','city','Israel','IL','Tel Aviv'),('jerusalem','city','Israel','IL','Jerusalem'),
('haifa','city','Israel','IL','Haifa'),('herzliya','city','Israel','IL','Herzliya'),('dubai','city','United Arab Emirates','AE','Dubai'),
('abu dhabi','city','United Arab Emirates','AE','Abu Dhabi'),('riyadh','city','Saudi Arabia','SA','Riyadh'),('jeddah','city','Saudi Arabia','SA','Jeddah'),
('doha','city','Qatar','QA','Doha'),('amman','city','Jordan','JO','Amman'),('cairo','city','Egypt','EG','Cairo'),
('cape town','city','South Africa','ZA','Cape Town'),('johannesburg','city','South Africa','ZA','Johannesburg'),('lagos','city','Nigeria','NG','Lagos'),
('nairobi','city','Kenya','KE','Nairobi'),('accra','city','Ghana','GH','Accra'),('casablanca','city','Morocco','MA','Casablanca'),
('kigali','city','Rwanda','RW','Kigali'),('kuala lumpur','city','Malaysia','MY','Kuala Lumpur'),('penang','city','Malaysia','MY','Penang'),
('jakarta','city','Indonesia','ID','Jakarta'),('bali','city','Indonesia','ID','Bali'),('manila','city','Philippines','PH','Manila'),
('makati','city','Philippines','PH','Makati'),('taguig','city','Philippines','PH','Taguig'),('pasig','city','Philippines','PH','Pasig'),
('quezon city','city','Philippines','PH','Quezon City'),('cebu','city','Philippines','PH','Cebu'),('ho chi minh city','city','Vietnam','VN','Ho Chi Minh City'),
('hanoi','city','Vietnam','VN','Hanoi'),('ha noi','city','Vietnam','VN','Hanoi'),('bangkok','city','Thailand','TH','Bangkok'),
('tokyo','city','Japan','JP','Tokyo'),('osaka','city','Japan','JP','Osaka'),('seoul','city','South Korea','KR','Seoul'),
('beijing','city','China','CN','Beijing'),('shanghai','city','China','CN','Shanghai'),('shenzhen','city','China','CN','Shenzhen'),
('hangzhou','city','China','CN','Hangzhou'),('guangzhou','city','China','CN','Guangzhou'),('taipei','city','Taiwan','TW','Taipei'),
('sydney','city','Australia','AU','Sydney'),('melbourne','town','Australia','AU','Melbourne'),('brisbane','city','Australia','AU','Brisbane'),
('perth','town','Australia','AU','Perth'),('adelaide','city','Australia','AU','Adelaide'),('canberra','city','Australia','AU','Canberra'),
('new south wales','region','Australia','AU',null),('nsw','region','Australia','AU',null),('queensland','region','Australia','AU',null),
('qld','region','Australia','AU',null),('western australia','region','Australia','AU',null),('south australia','region','Australia','AU',null),
('tasmania','region','Australia','AU',null),('auckland','city','New Zealand','NZ','Auckland'),('wellington','town','New Zealand','NZ','Wellington'),
('karachi','city','Pakistan','PK','Karachi'),('lahore','city','Pakistan','PK','Lahore'),('islamabad','city','Pakistan','PK','Islamabad'),
('rawalpindi','city','Pakistan','PK','Rawalpindi'),('dhaka','city','Bangladesh','BD','Dhaka'),('colombo','city','Sri Lanka','LK','Colombo'),
('kathmandu','city','Nepal','NP','Kathmandu'),('sao paulo','city','Brazil','BR','Sao Paulo'),('rio de janeiro','city','Brazil','BR','Rio de Janeiro'),
('belo horizonte','city','Brazil','BR','Belo Horizonte'),('florianopolis','city','Brazil','BR','Florianopolis'),('curitiba','city','Brazil','BR','Curitiba'),
('porto alegre','city','Brazil','BR','Porto Alegre'),('mexico city','city','Mexico','MX','Mexico City'),('ciudad de mexico','city','Mexico','MX','Mexico City'),
('cdmx','city','Mexico','MX','Mexico City'),('guadalajara','city','Mexico','MX','Guadalajara'),('monterrey','city','Mexico','MX','Monterrey'),
('buenos aires','city','Argentina','AR','Buenos Aires'),('cordoba','city','Argentina','AR','Cordoba'),('santiago','city','Chile','CL','Santiago'),
('bogota','city','Colombia','CO','Bogota'),('medellin','city','Colombia','CO','Medellin'),('lima','town','Peru','PE','Lima'),
('montevideo','city','Uruguay','UY','Montevideo'),('toronto','city','Canada','CA','Toronto'),('vancouver','town','Canada','CA','Vancouver'),
('montreal','city','Canada','CA','Montreal'),('ottawa','town','Canada','CA','Ottawa'),('calgary','city','Canada','CA','Calgary'),
('edmonton','city','Canada','CA','Edmonton'),('waterloo','town','Canada','CA','Waterloo'),('kitchener','city','Canada','CA','Kitchener'),
('mississauga','city','Canada','CA','Mississauga'),('winnipeg','city','Canada','CA','Winnipeg'),('halifax','town','Canada','CA','Halifax'),
('ontario','town','Canada','CA',null),('british columbia','region','Canada','CA',null),('quebec','region','Canada','CA',null),
('alberta','region','Canada','CA',null),('nova scotia','region','Canada','CA',null),('manitoba','region','Canada','CA',null),
('saskatchewan','region','Canada','CA',null),('new brunswick','town','Canada','CA',null),
-- [7] Codes, matched only as a whole comma or dash part in capitals.
('US','code','United States','US',null),('USA','code','United States','US',null),('UK','code','United Kingdom','GB',null),
('GB','code','United Kingdom','GB',null),('IND','code','India','IN',null),('KA','code','India','IN',null),('MH','code','India','IN',null),
('TS','code','India','IN',null),('DL','code','India','IN',null),('GJ','code','India','IN',null),('WB','code','India','IN',null),
('SG','code','Singapore','SG',null),('AU','code','Australia','AU',null),('NSW','code','Australia','AU',null),('VIC','code','Australia','AU',null),
('QLD','code','Australia','AU',null),('NZ','code','New Zealand','NZ',null),('IE','code','Ireland','IE',null),('FR','code','France','FR',null),
('DE','code','Germany','DE',null),('ES','code','Spain','ES',null),('PT','code','Portugal','PT',null),
('IT','code','Italy','IT',null),('CH','code','Switzerland','CH',null),('AT','code','Austria','AT',null),('BE','code','Belgium','BE',null),
('LU','code','Luxembourg','LU',null),('SE','code','Sweden','SE',null),('NO','code','Norway','NO',null),('DK','code','Denmark','DK',null),
('FI','code','Finland','FI',null),('PL','code','Poland','PL',null),('CZ','code','Czechia','CZ',null),('SK','code','Canada','CA',null),
('RO','code','Romania','RO',null),('ROU','code','Romania','RO',null),('HU','code','Hungary','HU',null),('BG','code','Bulgaria','BG',null),
('RS','code','Serbia','RS',null),('GR','code','Greece','GR',null),('UA','code','Ukraine','UA',null),('LT','code','Lithuania','LT',null),
('LV','code','Latvia','LV',null),('EE','code','Estonia','EE',null),('TR','code','Turkey','TR',null),('AE','code','United Arab Emirates','AE',null),
('ZA','code','South Africa','ZA',null),('NG','code','Nigeria','NG',null),('KE','code','Kenya','KE',null),('EG','code','Egypt','EG',null),
('PK','code','Pakistan','PK',null),('BD','code','Bangladesh','BD',null),('LK','code','Sri Lanka','LK',null),('NP','code','Nepal','NP',null),
('PH','code','Philippines','PH',null),('VN','code','Vietnam','VN',null),('MY','code','Malaysia','MY',null),('TH','code','Thailand','TH',null),
('JP','code','Japan','JP',null),('KR','code','South Korea','KR',null),('CN','code','China','CN',null),('HK','code','Hong Kong','HK',null),
('TW','code','Taiwan','TW',null),('BR','code','Brazil','BR',null),('MX','code','Mexico','MX',null),('CL','code','Chile','CL',null),
('PE','code','Peru','PE',null),('UY','code','Uruguay','UY',null),('CR','code','Costa Rica','CR',null),
('ON','code','Canada','CA',null),('BC','code','Canada','CA',null),('QC','code','Canada','CA',null),('AB','code','Canada','CA',null),
('NS','code','Canada','CA',null),('MB','code','Canada','CA',null),('NB','code','Canada','CA',null),
('AL','code','United States','US',null),('AK','code','United States','US',null),('AZ','code','United States','US',null),('AR','code','United States','US',null),
('CA','code','United States','US',null),('CO','code','United States','US',null),('CT','code','United States','US',null),('DC','code','United States','US',null),
('FL','code','United States','US',null),('GA','code','United States','US',null),('HI','code','United States','US',null),('ID','code','United States','US',null),
('IL','code','United States','US',null),('IA','code','United States','US',null),('KS','code','United States','US',null),('KY','code','United States','US',null),
('LA','code','United States','US',null),('ME','code','United States','US',null),('MD','code','United States','US',null),('MA','code','United States','US',null),
('MI','code','United States','US',null),('MN','code','United States','US',null),('MS','code','United States','US',null),('MO','code','United States','US',null),
('MT','code','United States','US',null),('NE','code','United States','US',null),('NV','code','United States','US',null),('NH','code','United States','US',null),
('NJ','code','United States','US',null),('NM','code','United States','US',null),('NY','code','United States','US',null),('NC','code','United States','US',null),
('ND','code','United States','US',null),('OH','code','United States','US',null),('OK','code','United States','US',null),('OR','code','United States','US',null),
('PA','code','United States','US',null),('RI','code','United States','US',null),('SC','code','United States','US',null),('SD','code','United States','US',null),
('TN','code','United States','US',null),('TX','code','United States','US',null),('UT','code','United States','US',null),('VT','code','United States','US',null),
('VA','code','United States','US',null),('WA','code','United States','US',null),('WV','code','United States','US',null),('WI','code','United States','US',null),
('WY','code','United States','US',null);

-- The first place a location names: country, country code and city (city is null when only a country or state is named).
create or replace function wilsy_private.place_of(loc text)
returns table(country text, country_code text, city text)
language sql stable parallel safe set search_path to ''
as $$
  with seg as (
    select s.seg, s.ord
    from unnest(regexp_split_to_array(left(coalesce(loc, ''), 300), '\s*(?:;|\||\n|\s/\s|\s+or\s+|\s+&\s+)\s*')) with ordinality as s(seg, ord)
    where btrim(s.seg) <> ''
  ),
  parts as (  -- comma, bracket and spaced-dash parts in their own case, for codes
    select seg.ord, btrim(p.part) as name, p.pos
    from seg, unnest(regexp_split_to_array(seg.seg, '\s*[,()\[\]:·]\s*|\s+[-–—]\s+')) with ordinality as p(part, pos)
  ),
  words as (  -- lower case, accents removed, one space between words
    select seg.ord, regexp_split_to_array(btrim(regexp_replace(
      translate(lower(seg.seg), 'áàâãäåāăąçćčéèêëēęíìîïīıñńóòôõöøōőúùûüūűýÿłśšşșżźžțğř', 'aaaaaaaaaccceeeeeeiiiiiinnoooooooouuuuuuyylsssszzztgr'),
      '[^a-z0-9]+', ' ', 'g')), ' ') as w
    from seg
  ),
  grams as (  -- every run of one to four words
    select words.ord, array_to_string(words.w[i:i + k - 1], ' ') as name, i as pos, k as len
    from words, generate_series(1, cardinality(words.w)) i, generate_series(1, 4) k
    where i + k - 1 <= cardinality(words.w)
  ),
  matched as (
    select g.ord, g.pos, g.len, n.kind, n.country, n.country_code, n.city
    from grams g join wilsy_private.place_names n on n.name = g.name and n.kind <> 'code'
  ),
  hits as (  -- a name inside a longer matched name does not count
    select m.* from matched m
    where not exists (select 1 from matched o where o.ord = m.ord and o.len > m.len and o.pos <= m.pos and o.pos + o.len >= m.pos + m.len)
    union all
    select p.ord, p.pos, 1, n.kind, n.country, n.country_code, n.city
    from parts p join wilsy_private.place_names n on n.name = p.name and n.kind = 'code'
  ),
  best as (
    select h.* from hits h
    order by h.ord, case h.kind when 'country' then 0 when 'city' then 1 when 'region' then 2 when 'code' then 3 else 4 end, h.pos, h.len desc
    limit 1
  )
  select b.country, b.country_code,
    coalesce((select h.city from hits h where h.ord = b.ord and h.country = b.country and h.city is not null order by h.pos limit 1), b.city)
  from best b
$$;

-- [triggers]
-- Jobs: fill the place when none is set, and read it again when the location text changes (unless the same
-- write sets the country itself). Partner jobs keep their own trigger (wilsy_partner_job_place).
create or replace function wilsy_private.job_place()
returns trigger language plpgsql set search_path to ''
as $$
declare
  p record;
  moved boolean := false;
begin
  if new.ats_platform = 'thejobcompany' then return new; end if;
  if tg_op = 'UPDATE' then
    moved := new.location is distinct from old.location and new.country is not distinct from old.country;
  end if;
  if new.country is null or moved then
    select * into p from wilsy_private.place_of(new.location);
    if found then
      new.country := p.country;
      new.country_code := p.country_code;
      if new.city is null or moved then new.city := p.city; end if;
    elsif moved then
      new.country := null;
      new.country_code := null;
      new.city := null;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists wilsy_place_job on public.jobs;
create trigger wilsy_place_job before insert or update of location, country on public.jobs
  for each row execute function wilsy_private.job_place();

-- Job locations with no country. Named to run after wilsy_partner_job_location_place, which fills partner rows.
create or replace function wilsy_private.job_location_place()
returns trigger language plpgsql set search_path to ''
as $$
declare p record;
begin
  select * into p from wilsy_private.place_of(new.location_text);
  if found then
    new.country := p.country;
    new.country_code := coalesce(new.country_code, p.country_code);
    new.city := coalesce(new.city, p.city);
  end if;
  return new;
end $$;

drop trigger if exists wilsy_place_job_location on public.job_locations;
create trigger wilsy_place_job_location before insert or update on public.job_locations
  for each row when (new.country is null) execute function wilsy_private.job_location_place();

commit;

-- [backfill] One spelling per country, then the rows that have no country, 5,000 at a time (each batch commits).
set statement_timeout = 0;
update public.jobs set country = 'United States', country_code = 'US' where country in ('USA', 'US', 'United States of America');
update public.job_locations set country = 'United States', country_code = 'US' where country in ('USA', 'US', 'United States of America');

do $$
declare after bigint := 0; top bigint; n bigint; total bigint := 0;
begin
  loop
    select max(id) into top from (select id from public.jobs where id > after order by id limit 5000) s;
    exit when top is null;
    update public.jobs j set country = p.country, country_code = p.country_code, city = coalesce(j.city, p.city)
    from (select s.id, x.country, x.country_code, x.city
          from public.jobs s cross join lateral wilsy_private.place_of(s.location) x
          where s.id > after and s.id <= top and s.country is null and s.ats_platform is distinct from 'thejobcompany') p
    where j.id = p.id;
    get diagnostics n = row_count;
    total := total + n;
    after := top;
    commit;
  end loop;
  raise notice 'jobs given a country: %', total;
end $$;

do $$
declare after bigint := 0; top bigint; n bigint; total bigint := 0;
begin
  loop
    select max(id) into top from (select id from public.job_locations where id > after order by id limit 5000) s;
    exit when top is null;
    update public.job_locations l set country = p.country, country_code = coalesce(l.country_code, p.country_code), city = coalesce(l.city, p.city)
    from (select s.id, x.country, x.country_code, x.city
          from public.job_locations s cross join lateral wilsy_private.place_of(s.location_text) x
          where s.id > after and s.id <= top and s.country is null
            and not exists (select 1 from public.jobs pj where pj.id = s.job_id and pj.ats_platform = 'thejobcompany')) p
    where l.id = p.id;
    get diagnostics n = row_count;
    total := total + n;
    after := top;
    commit;
  end loop;
  raise notice 'job locations given a country: %', total;
end $$;
