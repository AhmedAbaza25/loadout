# Takes img/covers/ (small, and large with -l) for the cartridges whose games are not in the sample library: each game's present cover, as its store shows it now. python3 site/make/carts.py
import json,os,subprocess,tempfile,urllib.parse
from PIL import Image
C=os.path.dirname(os.path.abspath(__file__))+'/../img/covers/'
STEAM=dict(silksong=1030300,hades2=1145350,takestwo=1426210,sekiro=814380,phantomblade=4115450,tlou=1888930)
OTHER=dict(minecraft='https://store-images.s-microsoft.com/image/apps.17382.13510798885735219.9735d495-578c-4a4c-b892-3eb3a780b3a0.d3792486-cf98-40c0-a2c1-d6443f0e2b70')  # Microsoft's store, "Poster"
def get(u):return subprocess.run(['curl','-sfL','-m','25',u],check=True,capture_output=True).stdout
if __name__=='__main__':
  ask=dict(ids=[dict(appid=a) for a in STEAM.values()],context=dict(language='english',country_code='US'),data_request=dict(include_assets=True))
  now={i['appid']:i['assets']['library_capsule_2x'] for i in json.loads(get('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json='+urllib.parse.quote(json.dumps(ask))))['response']['store_items']}
  for k,u in {**{k:f'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{a}/{now[a]}' for k,a in STEAM.items()},**OTHER}.items():
    with tempfile.TemporaryFile() as t:
      t.write(get(u));a=Image.open(t).convert('RGB')
      for n,w,q in(('-l',560,80),('',300,84)):a.resize((w,w*3//2),Image.LANCZOS).save(f'{C}{k}{n}.webp',quality=q,method=6)
