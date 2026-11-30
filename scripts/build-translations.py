"""Build offline storefront dictionaries from public site copy (no customer data).
Run explicitly to refresh after English copy changes. Requires network access.
"""
import concurrent.futures, html, json, re, time, urllib.parse, urllib.request
from pathlib import Path
from html.parser import HTMLParser
ROOT = Path(__file__).resolve().parents[1]
LANGUAGES = ('ta', 'te', 'hi', 'bn', 'mr')
def normal(text):
    return ' '.join(html.unescape(text).split())
texts = set()
def add(text):
    text = normal(text)
    if re.search(r'\$\{|[{}=<>]|^\(|^\d+px|^[A-Za-z_-]+ [A-Za-z_-]+$', text) and ('${' in text or any(c in text for c in '=<>') or text.startswith('(') or 'px ' in text): return
    if re.search(r'[A-Za-z]{2}', text) and not re.search(r'https?://|\.html|\.js|\.png|\.jpg|@|^#[\w-]+', text):
        texts.add(text)
class CopyParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in ('script','style','svg'): self.skip += 1
        if not self.skip:
            for key,value in attrs:
                if key in ('alt','title','placeholder','aria-label') and value: add(value)
    def handle_endtag(self,tag):
        if tag in ('script','style','svg'): self.skip = max(0,self.skip-1)
    def handle_data(self,text):
        if not self.skip: add(text)
def parse(text):
    p=CopyParser();p.feed(text)
for path in list(ROOT.glob('*.html')) + list((ROOT/'products').glob('*.html')):
    parse(path.read_text(encoding='utf-8'))
# Read string literals in the storefront scripts, including generated HTML.
for path in (ROOT/'js').glob('*.js'):
    if path.name in ('header-controls.js','localization.js','translations.js'): continue
    source=path.read_text(encoding='utf-8')
    source=re.sub(r'^\s*//.*$', '', source, flags=re.M)
    for match in re.finditer(r'''"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'|`((?:\\.|[^`\\])*)`''',source):
        value=next(v for v in match.groups() if v is not None)
        value=re.sub(r'\\u([0-9a-fA-F]{4})',lambda m:chr(int(m[1],16)),value).replace("\\'", "'").replace('\\"','"')
        if '<' in value: parse(value)
        elif re.match('[A-Z]',value) or ' ' in value and not re.search(r'[{}=;<>]|\$|\\|\.[a-zA-Z]',value): add(value)
# Admin-managed public content is part of the shipped English source as well.
COPY_KEYS={'kicker','title','titleTop','titleBottom','cta','imageAlt','topic','name','type','description','taxNote','shippingNote','benefits','howToUse','cautions','label','text','subtitle','message','headline','sub','heading','lead','accent','desc','buttonText','emptyMessage','alt','whatsappLabel','emailLabel','instagramLabel'}
def collect(value,key=''):
    if isinstance(value,dict):
        for k,v in value.items():collect(v,k)
    elif isinstance(value,list):
        for v in value:collect(v,key)
    elif isinstance(value,str) and key in COPY_KEYS:
        parse(value)
        if key == 'topic' and ' ' in value:
            lead,accent=value.rsplit(' ',1);add(lead);add(accent)
for path in (ROOT/'data').glob('*.json'):collect(json.loads(path.read_text(encoding='utf-8')))
# Templates preserve interpolated values such as counts, prices, and product names.
TEMPLATES=[
 '{0} item in your cart','{0} items in your cart','{0} each','{0} added to cart',
 'Free shipping on orders above {0}.','Add {0} more for free shipping.',
 '{0} ({1}% off)','{0}% OFF','Mobile: {0}',
 'Based on {0} review','Based on {0} reviews','Rated {0} out of 5',
 'Signed in as {0} — your review will be posted under your account.',
 'Write a few words about {0}.','No reviews yet. Be the first to rate and review {0}.',
 'No matches for “{0}”. Try “tint”, “gloss” or a shade name.',
 '{0} of {1}: Video','{0} of {1}: Photo','Show photo {0}',
 '{0} product gallery','{0} photos and video. Swipe or use left and right arrow keys.',
 'Choose {0} media','Remove {0}','Decrease quantity of {0}','Increase quantity of {0}',
 '{0} stars','{0} star','Size: {0}','Account: {0}','How was your {0} experience?',
]
texts.update(TEMPLATES)
texts.update(['Light Mode','Switch to light mode'])
# Brand and shade names remain identifiers in every language.
brands={'NikS','NIKS','NikS Cosmetics','Cosmetics','MozhiTech Solutions','Razorpay','iThink Logistics','GSTIN','EN','09AGRPF2836L1ZW'}
products=json.loads((ROOT/'data/catalog.json').read_text(encoding='utf-8'))['products']
brands.update(p['name'] for p in products)
texts.difference_update(brands)
texts={s for s in texts if not re.match(r'^(EN|TA|TE|HI|BN|MR) ·',s)}
legacy=json.loads((ROOT/'data/locales/legacy.json').read_text(encoding='utf-8'))
seed={lang:{} for lang in LANGUAGES}
for key,source in legacy['en'].items():
    if '<' not in source:
        texts.add(normal(source))
        for lang in LANGUAGES:seed[lang][normal(source)]=legacy[lang][key]
output=ROOT/'data/locales';output.mkdir(exist_ok=True)
(output/'sources.json').write_text(json.dumps(sorted(texts),ensure_ascii=False,indent=2),encoding='utf-8')
def translate_batch(lang,strings):
    query='\n'.join(strings)
    url='https://translate.googleapis.com/translate_a/single?'+urllib.parse.urlencode({'client':'gtx','sl':'en','tl':lang,'dt':'t','q':query})
    for attempt in range(4):
        try:
            request=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
            data=json.loads(urllib.request.urlopen(request,timeout=45).read())
            result=''.join(part[0] for part in data[0] if part[0]).strip().split('\n')
            result=[s.strip() for s in result if s.strip()]
            if len(result)!=len(strings):
                if len(strings)==1: return {strings[0]:' '.join(result)}
                return {s:translate_batch(lang,[s])[s] for s in strings}
            return dict(zip(strings,result))
        except Exception:
            if attempt==3:raise
            time.sleep(1+attempt)
def build(lang):
    path=output/(lang+'.json')
    translated=json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
    translated={source:value for source,value in translated.items() if source in texts}
    translated.update(seed[lang])
    translated.update(json.loads((output/'overrides.json').read_text(encoding='utf-8-sig')).get(lang,{}))
    missing=[s for s in sorted(texts) if s not in translated]
    batches=[];batch=[];length=0
    for s in missing:
        if length+len(s)>2200 and batch:batches.append(batch);batch=[];length=0
        batch.append(s);length+=len(s)+1
    if batch:batches.append(batch)
    for index,batch in enumerate(batches):
        translated.update(translate_batch(lang,batch))
        path.write_text(json.dumps(translated,ensure_ascii=False,indent=2),encoding='utf-8')
        print(lang,index+1,'/',len(batches),flush=True)
    # A corrupted placeholder must never silently corrupt a cart amount or name.
    for source in TEMPLATES:
        value=translated[source]
        value=re.sub(r'\{\s*([0-9])\s*\}',r'{\1}',value)
        if sorted(re.findall(r'\{\d\}',source)) != sorted(re.findall(r'\{\d\}',value)):
            raise ValueError('Invalid translation placeholders: '+lang+' '+source+' => '+value)
        translated[source]=value
    overrides=json.loads((output/'overrides.json').read_text(encoding='utf-8-sig'))
    translated.update(overrides.get(lang,{}))
    path.write_text(json.dumps(translated,ensure_ascii=False,indent=2),encoding='utf-8')
    return lang,translated
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool: dictionaries=dict(pool.map(build,LANGUAGES))
    rich={key:{'text':normal(re.sub('<[^>]+>','',value)),**{lang:legacy[lang][key] for lang in LANGUAGES}} for key,value in legacy['en'].items() if '<' in value}
    bundle={'richText':rich,'languages':dictionaries,'templates':TEMPLATES,'preserve':sorted(brands)}
    (ROOT/'js/translations.js').write_text('// Generated by scripts/build-translations.py. Public copy only; no runtime translation service.\nwindow.NiksTranslations = '+json.dumps(bundle,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    print('Bundled',len(texts),'strings per language.',flush=True)
