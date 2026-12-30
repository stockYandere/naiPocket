(function(){
'use strict';
var CATS=[{key:'characters',label:'캐릭터',file:'characters.tsv'},{key:'outfits',label:'의상',file:'outfit.txt'},{key:'locations',label:'장소',file:'location.txt'},{key:'emotions',label:'감정',file:'emotion.txt'},{key:'actions',label:'행동',file:'action.txt'},{key:'compositions',label:'구도',file:'composition.txt'},{key:'weather',label:'날씨',file:'weather.txt'}];
var CHARACTER_ALIASES=Object.create(null),BUILTIN={},BUILTIN2={},fullPage=0,ENTRY_PAGE_SIZE=8,editingId='',selectedGroups={},pressTimer=null,actionGroup=null,randomConfigIndex=-1,randomConfigDraft=null,returnToRandomSettings=false,entrySearch='',searchAllGroups=false;
var run={active:false,waiting:false,paused:false,pausing:false,stop:false,completed:0,target:0,errors:0,timer:null,tick:null,lastSelections:null};
function q(s,r){return(r||document).querySelector(s)}
function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function id(){return'g_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8)}
function key(v){return String(v||'').trim().toLowerCase().replace(/\s+/g,' ')}
function dedupe(a){var s={};return a.filter(function(e){var k=key(e.prompt);if(!k||s[k])return false;s[k]=1;return true})}
function parseText(category,text,builtinIdentity){var seen={},out=[];String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/).forEach(function(line,i){line=line.trim();if(!line)return;var prompt=line,work='';if(category==='characters'){var p=line.split('\t');prompt=(p[0]||'').trim();work=(p[1]||'').trim()}if(!prompt||prompt.length>500||seen[key(prompt)]||(category==='characters'&&NAICharacterExclusions.isExcluded(prompt)))return;seen[key(prompt)]=1;var e={id:category+'_'+i+'_'+Math.random().toString(36).slice(2,5),prompt:prompt};if(category==='characters'){e.copyright=work.slice(0,120);if(builtinIdentity&&p[2])e.builtinKey=key(p[2])}out.push(e)});return out}
var BUNDLE_TEXT_FALLBACK={"outfit-coordinates-2026.txt": "camisole, jeans, flats\ncamisole, pleated skirt, socks, loafers\ncamisole, long skirt, sneakers\ncamisole, pants, pumps\nsweater, collared shirt, pleated skirt, loafers\nsweater, collared shirt, jeans, sneakers\nsweater, collared shirt, pants, oxfords\nsweater, collared shirt, miniskirt, pantyhose, ankle boots\nt-shirt, jeans, sneakers\nt-shirt, pants, loafers\nt-shirt, miniskirt, knee boots\nt-shirt, long skirt, flats\nstriped shirt, long sleeves, jeans, flats\nstriped shirt, long sleeves, pants, loafers\nstriped shirt, long sleeves, long skirt, sandals\nstriped shirt, long sleeves, denim shorts, sneakers\ncollared shirt, short sleeves, bubble skirt, sneakers\ncollared shirt, short sleeves, pleated skirt, sneakers\ncollared shirt, short sleeves, miniskirt, socks, loafers\ncollared shirt, short sleeves, long skirt, sneakers\nfrilled shirt, jeans, pumps\nfrilled shirt, long skirt, sandals\nfrilled shirt, miniskirt, mary janes\nfrilled shirt, pants, flats\nsweater, ribbed sweater, long skirt, sneakers\nsweater, ribbed sweater, long skirt, cowboy boots\nsweater, ribbed sweater, jeans, ankle boots\nsweater, ribbed sweater, denim shorts, sandals\nt-shirt, long skirt, sneakers\nt-shirt, jeans, ankle boots\ncamisole, long skirt, sandals\ncamisole, pants, sneakers\ncamisole, miniskirt, flats\ncamisole, denim shorts, sneakers\ntank top, jeans, sandals\ntank top, pants, flats\ntank top, long skirt, sandals\ntank top, pleated skirt, sneakers\ncollared shirt, pleated skirt, loafers\ncollared shirt, pants, oxfords\ncollared shirt, jeans, flats\ncollared shirt, miniskirt, socks, mary janes\ncollared shirt, pants, loafers\ncollared shirt, long skirt, ankle boots\ncollared shirt, miniskirt, pantyhose, knee boots\nblouse, jeans, pumps\nblouse, pants, pumps\nblouse, pleated skirt, flats\nblouse, miniskirt, mary janes\noff-shoulder shirt, long sleeves, long skirt, sandals\noff-shoulder shirt, long sleeves, jeans, pumps\noff-shoulder shirt, long sleeves, miniskirt, knee boots\noff-shoulder shirt, long sleeves, pants, flats\nhoodie, jeans, sneakers\nhoodie, cargo skirt, sneakers\ncropped hoodie, leggings, ankle socks, sneakers\nhoodie, pleated skirt, sneakers\nsweater, loose clothes, jeans, sneakers\nsweater, loose clothes, long skirt, sneakers\nsweater, loose clothes, pants, sneakers\nsweater, loose clothes, miniskirt, socks, loafers\nsports bra, yoga pants, barefoot\ntennis uniform, sleeveless shirt, pleated skirt, sneakers\nvolleyball uniform, short shorts, knee pads, sneakers\ncheerleader, crop top, pleated skirt, sneakers\ntank top, lowleg pants, jeans, sneakers\ntank top, miniskirt, knee boots\ntank top, long skirt, flats\ntank top, pants, loafers\nturtleneck sweater, pants, loafers\nturtleneck sweater, long skirt, ankle boots\nturtleneck sweater, jeans, flats\nturtleneck sweater, miniskirt, pantyhose, knee boots\nblouse, skirt, pumps\nblouse, pleated skirt, loafers\nblouse, long skirt, flats\nwaistcoat, sleeveless, pants, sandals\nwaistcoat, sleeveless, jeans, flats\nwaistcoat, sleeveless, long skirt, loafers\nwaistcoat, sleeveless, shorts, socks, loafers\nblouse, see-through sleeves, camisole, long skirt, pumps\nblouse, see-through sleeves, camisole, pants, pumps\nblouse, see-through sleeves, camisole, jeans, flats\nblouse, see-through sleeves, camisole, pleated skirt, sandals\ncamisole, jeans, sandals\ncamisole, pants, flats\ncrop top, jeans, sneakers\ncrop top, cargo skirt, sneakers\ncrop top, long skirt, sandals\ncrop top, denim shorts, high tops\naran sweater, jeans, ankle boots\naran sweater, long skirt, boots\naran sweater, pants, loafers\naran sweater, miniskirt, pantyhose, knee boots\nturtleneck sweater, jeans, ankle boots\nturtleneck sweater, pleated skirt, pantyhose, loafers\nturtleneck sweater, pants, oxfords\nturtleneck sweater, long skirt, boots\nsweater, jeans, sneakers\nsweater, plaid skirt, pantyhose, loafers\nsweater, pants, ankle boots\nsweater, long skirt, boots\nturtleneck sweater, jeans, knee boots\ncollared shirt, plaid skirt, socks, mary janes\ncollared shirt, jeans, sneakers\ndress shirt, long sleeves, pants, pumps\ndress shirt, long sleeves, jeans, flats\ndress shirt, long sleeves, long skirt, sandals\ndress shirt, long sleeves, pleated skirt, loafers\nsleeveless turtleneck, ribbed sweater, long skirt, sandals\nsleeveless turtleneck, ribbed sweater, jeans, flats\nsleeveless turtleneck, ribbed sweater, shorts, loafers\nsleeveless turtleneck, ribbed sweater, pants, sandals\nt-shirt, pleated skirt, sneakers\nt-shirt, bubble skirt, sneakers\nt-shirt, miniskirt, sneakers\ndress, sleeveless dress, spaghetti strap, flats\ndress, sleeveless dress, spaghetti strap, ankle boots\ndress, sleeveless dress, spaghetti strap, pumps\ndress, sleeveless dress, spaghetti strap, shirt, sneakers\ndress, floral print, sandals\ndress, floral print, flats\ndress, floral print, sneakers\ndress, floral print, ankle boots\ndress, collared dress, buttons, loafers\ndress, collared dress, buttons, sneakers\ndress, collared dress, buttons, ankle boots\ndress, collared dress, buttons, sandals\nsweater dress, knee boots\nsweater dress, ankle boots\nsweater dress, flats\nsweater dress, sneakers\ndress, frilled dress, mary janes, socks\ndress, frilled dress, sandals\ndress, frilled dress, flats\ndress, frilled dress, sneakers\ndress, long dress, pumps\ndress, long dress, high heels\ndress, long dress, halterneck, sandals\ndress, long dress, off shoulder, pumps\nsundress, sandals\nsundress, flats\nsundress, sneakers\nsundress, cross-laced sandals\ndress, short dress, knee boots\ndress, short dress, mary janes, socks\ndress, short dress, ankle boots\ndress, short dress, flats\npink shirt, pants, pumps\nwhite shirt, white pants, black sandals, socks\nwhite shirt, sleeveless shirt, blouse, see-through, red pants, pumps\npink shirt, collared shirt, skirt, burgundy skirt, pumps\ndress, a-line dress, square neckline, puff sleeves, midi length, mary janes\ndress, mermaid dress, sweetheart neckline, satin, pumps\ndress, empire waist, flutter sleeves, ankle length, sandals\ndress, wrap dress, v-neck, short sleeves, asymmetric hem, pumps\ndress, fit-and-flare dress, boat neck, three-quarter sleeves, ballet flats\ndress, trapeze dress, sleeveless, geometric print, ankle boots\ndress, high-low hem, halterneck, chiffon, sandals\ndress, drop waist, pleated hem, short sleeves, oxfords\ndress, tulip skirt, one shoulder, knee length, pumps\ndress, balloon sleeves, smocked bodice, tiered skirt, flats\ndress, velvet, princess seams, long sleeves, square neckline, pumps\ndress, denim dress, zipper, short sleeves, sneakers\ndress, crochet dress, lined bodice, scalloped hem, sandals\ndress, gingham, ruffled sleeves, gathered waist, mary janes\ndress, embroidered bodice, mesh sleeves, layered tulle skirt, flats\ndress, houndstooth, high collar, fitted waist, ankle boots\ndress, patchwork, flared sleeves, long skirt, sandals\ndress, polka dot, peter pan collar, short sleeves, pumps\ndress, seersucker, racerback, midi length, espadrilles\ndress, jacquard, lantern sleeves, structured flared skirt, pumps\njumpsuit, wide sleeves, cinched waist, wide-leg pants, sandals\njumpsuit, sleeveless, square neckline, cropped pants, flats\njumpsuit, halterneck, flared pants, satin, pumps\njumpsuit, denim, front zipper, tapered pants, sneakers\njumpsuit, long sleeves, stand collar, pleated waist, oxfords\njumpsuit, one shoulder, asymmetrical bodice, straight-leg pants, pumps\nromper, puff sleeves, floral print, ruffled shorts, sandals\nromper, collared bodice, front buttons, pleated shorts, loafers\noveralls, pinstripe, fitted t-shirt, wide-leg pants, high tops\noverall dress, corduroy, striped turtleneck, a-line skirt, ankle boots\nboat-neck top, three-quarter sleeves, culottes, ballet flats\npuff-sleeve blouse, sweetheart neckline, flared jeans, platform shoes\nasymmetric top, diagonal neckline, wrap skirt, sandals\npeplum top, sleeveless, pencil skirt, pumps\nhenley shirt, waffle knit, paperbag-waist shorts, sneakers\nsmocked blouse, balloon sleeves, denim maxi skirt, ankle boots\nhalter top, pleated palazzo pants, sandals\nsquare-neck top, ribbed knit, button-front midi skirt, loafers\nwrap blouse, bell sleeves, tapered trousers, pumps\nlace blouse, lined bodice, cap sleeves, linen shorts, espadrilles\nprint shirt, high-waist shorts, ankle socks, sneakers\npolo shirt, denim skirt, hair ribbon, sneakers\nlace shirt, camisole, high-waist skirt, ankle boots\nasymmetric crop top, one long sleeve, skort, platform sneakers\ntied shirt, denim shorts, hair scarf, sandals\npolo shirt, pleated tennis skirt, high tops\nsleeveless denim top, front zipper, cargo shorts, sneakers\nraglan shirt, cropped sleeves, wide-leg jeans, skate shoes\nribbed tank top, drawstring maxi skirt, platform sandals\ncropped sweater, puffy sleeves, leggings, sneakers\nsports bra, leggings, sneakers\ntrack uniform, crop top, short shorts, sneakers\ntennis uniform, polo shirt, pleated skirt, wristband, sneakers\ntank top, short shorts, ankle socks, sneakers\nsleeveless hoodie, crop top, leggings, sneakers\npolo shirt, miniskirt, kneehighs, sneakers\nballet, leotard, tutu, ballet slippers\nfigure skating dress, gradient dress, ice skates\nrhythmic gymnastics, sleeveless leotard, hair ribbon, gymnastics ribbon\ndancer, off-shoulder shirt, layered skirt, ankle ribbon\nretro dress, 1950s style, swing skirt, short sleeves, gingham, pumps\nretro dress, 1920s style, dropped waist, fringe hem, sleeveless, t-strap heels\nretro dress, 1960s style, shift dress, sleeveless, color block, go-go boots\nretro dress, 1970s style, paisley print, bishop sleeves, long skirt, sandals\nretro dress, 1980s style, angular shoulders, fitted waist, knee length, pumps\nretro dress, 1940s style, sailor collar, flared skirt, short sleeves, oxfords\nretro blouse, pointed collar, bell-bottom pants, platform sandals\nretro knit top, geometric pattern, corduroy flared skirt, tall boots\nretro blouse, puff sleeves, high-waisted sailor pants, loafers\nretro t-shirt, ringer shirt, striped shorts, canvas sneakers\nblouse, high neck, pleated front, satin midi skirt, pumps\nsleeveless blouse, draped neckline, tailored culottes, slingback heels\nsilk top, cap sleeves, wide-leg trousers, pointed flats\nfitted turtleneck, herringbone pencil skirt, ankle boots\nboat-neck blouse, dolman sleeves, pleated trousers, loafers\nblouse, cape sleeves, fitted bodice, fishtail skirt, pumps\nribbed knit top, elbow sleeves, flared midi skirt, ballet flats\nsleeveless top, twisted neckline, asymmetric midi skirt, sandals\nblouse, bishop sleeves, mandarin collar, cropped tailored trousers, pumps\nsatin top, square neckline, short sleeves, high-waisted a-line skirt, kitten heels\ncheongsam, short sleeves, floral embroidery, knee length, side slit, pumps\nhanbok, short jeogori, long chima, pastel colors, embroidered fabric, flat shoes\nkimono, komon pattern, narrow obi, ankle length, zori\nhanfu, ruqun, short-sleeved upper garment, high-waisted long skirt, embroidered shoes\nsari, fitted short-sleeved blouse, pleated draped silk, sandals\nao dai, stand collar, fitted tunic, wide-leg silk trousers, flats\ndirndl, fitted bodice, white puff-sleeve blouse, flared midi skirt, mary janes\nkaftan dress, embroidered neckline, flowing long sleeves, ankle length, sandals\nkebaya, embroidered fitted blouse, opaque lining, patterned long skirt, sandals\nhuipil, geometric woven blouse, gathered long skirt, flat shoes\nfantasy dress, elven style, leaf-pattern embroidery, pointed hem, fitted sleeves, flat boots\nfantasy outfit, fitted tunic, lace-up front, slim trousers, knee boots\nfantasy dress, celestial pattern, high neckline, layered asymmetric skirt, pumps\nfantasy outfit, quilted gambeson, fitted trousers, tall boots\nfantasy dress, medieval style, square neckline, trumpet sleeves, brocade skirt, slippers\nfantasy outfit, steampunk blouse, fitted waist, striped bustle skirt, ankle boots\nfantasy outfit, leather bodice, opaque undershirt, pleated skirt, lace-up boots\nfantasy dress, crystalline geometric panels, high collar, structured skirt, boots\nfantasy outfit, fitted embroidered vest worn as a top, wide-leg pants, slippers\nfantasy dress, aquatic motif, scalloped sleeves, wave-shaped layered skirt, sandals\nstage costume, sequin top, flared trousers, platform shoes\nstage costume, puff-sleeve blouse, tiered miniskirt, knee socks, mary janes\nstage costume, color-block tunic, asymmetric hem, fitted shorts, ankle boots\nstage costume, long-sleeved bodice, geometric print, pleated metallic skirt, boots\nstage costume, satin blouse, ruffled placket, high-waisted shorts, pumps\nstage costume, fitted cropped top, sheer sleeves, opaque long skirt, sandals\nstage costume, sleeveless tunic, mirrored fabric, slim trousers, platform boots\nstage costume, sailor-collar top, scalloped shorts, knee socks, loafers\nstage costume, fitted short-sleeved top, fringe skirt, dance shoes\nstage costume, embroidered bodice, puff sleeves, split overskirt with opaque shorts, boots\ngothic dress, high collar, lace sleeves, opaque bodice, tiered long skirt, lace-up boots\ngothic outfit, ribbed long-sleeved top, plaid pleated skirt, tights, platform shoes\ngothic dress, pointed collar, puff sleeves, cross-laced waist, mary janes\ngothic outfit, structured sleeveless top, ruffled high-low skirt, ankle boots\ngothic dress, bell sleeves, damask pattern, fitted waist, tall boots\ngothic outfit, lace-paneled lined blouse, pinstripe trousers, pointed shoes\ngothic dress, sailor collar, long sleeves, flared knee-length skirt, mary janes\ngothic outfit, asymmetric knitted top, layered tulle midi skirt, platform boots\ngothic dress, sweetheart neckline, puff sleeves, bustled long skirt, pumps\ngothic outfit, ruched velvet top, tiered shorts, opaque tights, lace-up shoes\nmaid dress, peter pan collar, short puff sleeves, frilled hem, opaque tights, mary janes\nsailor uniform, short-sleeved sailor top, pleated skirt, knee socks, loafers\nnurse uniform, collared short-sleeved dress, button front, flat shoes\nchef hat, frilled apron, gingham dress, flats\nflight attendant uniform, fitted short-sleeved blouse, pencil skirt, pumps\nberet, blouse, suspender skirt, ribbon, loafers\nyume kawaii, star print, layered skirt, platform footwear\nidol clothes, corset, frilled skirt, knee boots\npillbox hat, collared shirt, neck ribbon, pencil skirt, pumps\nlab coat, sleeveless dress, pantyhose, pumps\nloungewear, pajama shirt, contrast piping, matching long pants, slippers\nloungewear, ribbed long-sleeved top, matching knit shorts, slippers\nloungewear, waffle-knit tunic, matching leggings, socks\nloungewear, cotton camisole, matching wide-leg pajama pants, slippers\nloungewear, short-sleeved henley, gingham shorts, slippers\nloungewear, fleece pullover, matching tapered pants, socks\nloungewear, jersey sleep dress, raglan sleeves, knee length, slippers\nloungewear, loose v-neck top, striped cropped pants, slippers\nloungewear, velour top, half zipper, matching flared pants, slippers\nloungewear, linen short-sleeved shirt, matching drawstring shorts, slippers\n", "location-dates-scenery.txt": "indoors, cafe, window, table, chair, potted plant\nindoors, cafe, bookshelf, table, chair\nindoors, cat cafe, cat, table, window\noutdoors, cafe, garden, table, chair, flower\noutdoors, cafe, beach, ocean, parasol, table\noutdoors, cafe, balcony, railing, potted plant\noutdoors, cafe, alley, stone walkway, potted plant\nindoors, cafe, window, raindrops, table\nindoors, bakery, cafe, bread, display case\nindoors, cafe, record store, vinyl record, table\nindoors, restaurant, window, table, wine glass\nindoors, restaurant, table, candle, wine glass\noutdoors, restaurant, garden, table, flower\noutdoors, restaurant, river, table, railing\noutdoors, restaurant, beach, ocean, table\nindoors, hotel, sofa, window, table\noutdoors, rooftop, cityscape, railing, table\noutdoors, rooftop, bar, cityscape, wine glass\nindoors, bar, piano, stage, table\nindoors, art gallery, painting (object), picture frame, wall\nindoors, museum, sculpture, window\nindoors, library, bookshelf, table, window\nindoors, bookstore, bookshelf, book\nindoors, flower shop, bouquet, potted plant\nindoors, mall, escalator, shop\nindoors, aquarium, fish, underwater\nindoors, arcade, arcade cabinet\nindoors, bowling alley, bowling ball\nindoors, movie theater, seat, screen\nindoors, theater, stage, curtain\nindoors, planetarium, star (sky), ceiling\nindoors, observatory, window, cityscape\nindoors, greenhouse, plant, flower, glass\nindoors, skating rink, ice\noutdoors, park, bench, tree, path\noutdoors, park, fountain, flower\noutdoors, garden, gazebo, flower\noutdoors, garden, rose, arch, path\noutdoors, river, path, railing, tree\noutdoors, canal, bridge, stone walkway\noutdoors, cherry blossoms, path, river\noutdoors, amusement park, ferris wheel, carousel\noutdoors, amusement park, carousel\nindoors, ferris wheel, window, cityscape\noutdoors, market, market stall, lantern, street\noutdoors, festival, lantern, market stall, food\noutdoors, beach, path, ocean, palm tree\noutdoors, harbor, pier, sailboat\noutdoors, lake, path, tree, bench\noutdoors, onsen, river, bridge, lantern\noutdoors, beach, sand, ocean, waves\noutdoors, beach, seashell, sand, waves\noutdoors, shore, rock, ocean, waves\noutdoors, cliff, ocean, horizon\noutdoors, lighthouse, cliff, ocean\noutdoors, cave, shore, ocean\noutdoors, island, beach, palm tree, ocean\nunderwater, coral, fish, seafloor\noutdoors, wetland, tree, river\noutdoors, pier, ocean, railing\noutdoors, beach, sand, island, ocean\noutdoors, hill, grass, ocean, horizon\noutdoors, lake, mountain, forest\noutdoors, lake, hut, forest\noutdoors, lake, dock, wooden bridge\noutdoors, pond, water lily flower, garden\noutdoors, pond, stone walkway, garden\noutdoors, river, valley, mountain\noutdoors, stream, rock, forest\noutdoors, waterfall, path, forest\noutdoors, waterfall, lake, rock, forest\noutdoors, waterfall, forest, moss\noutdoors, bamboo forest, path\noutdoors, forest, path, tree\noutdoors, forest, wooden bridge, stream\noutdoors, forest, tree, moss\noutdoors, forest, treehouse, wooden bridge\noutdoors, flower field, path, hill\noutdoors, flower field, sunflower, path\noutdoors, garden, tulip, path\noutdoors, flower field, purple flower, hill\noutdoors, meadow, flower, grass\noutdoors, wheat field, path, rural\noutdoors, rice paddy, mountain, rural\noutdoors, windmill, grasslands, flower\noutdoors, hill, village, stone walkway\noutdoors, mountain, village, path\noutdoors, mountain, mountainous horizon, grass\noutdoors, meadow, mountain, flower\noutdoors, glacier, lake, mountain\noutdoors, mountain, snow, valley\noutdoors, onsen, snow, mountain\noutdoors, forest, autumn leaves, path\noutdoors, lake, autumn leaves, mountain\noutdoors, beach, sand, hill, ocean\noutdoors, desert, oasis, palm tree\noutdoors, canyon, river, cliff\ncave, water, rock\noutdoors, salt flats, water, reflection\noutdoors, volcano, mountain, rock\noutdoors, eiffel tower, park, tree\noutdoors, eiffel tower, river, bridge\noutdoors, louvre pyramid, architecture, fountain\noutdoors, arc de triomphe, street, architecture\noutdoors, palace of versailles, garden, fountain\noutdoors, mont st-michel, island, ocean\noutdoors, notre dame de paris, river, bridge\noutdoors, colosseum, ruins, stone walkway\noutdoors, florence cathedral, town square\noutdoors, leaning tower of pisa, grass\noutdoors, venice, canal, bridge\noutdoors, venice, canal, boat, architecture\noutdoors, milan cathedral, town square\noutdoors, neuschwanstein castle, mountain, forest\noutdoors, sagrada familia, architecture\noutdoors, old town square, prague, architecture\noutdoors, elizabeth tower, river, architecture\noutdoors, buckingham palace, garden\noutdoors, stonehenge, grasslands\noutdoors, hagia sophia, architecture\noutdoors, taj mahal, garden, water, reflection\noutdoors, angkor wat, ruins, tree\noutdoors, borobudur temple, mountain, architecture\noutdoors, petra, canyon, ruins\noutdoors, great wall of china, mountain\noutdoors, mount fuji, lake, reflection\noutdoors, mount fuji, cherry blossoms, lake\noutdoors, fushimi inari taisha, torii, path\noutdoors, himeji castle, cherry blossoms\noutdoors, osaka castle, garden, pond\noutdoors, tokyo tower, cityscape\noutdoors, tokyo skytree, river, cityscape\noutdoors, golden gate bridge, ocean, cliff\noutdoors, brooklyn bridge, river, cityscape\noutdoors, grand canyon, canyon, river\noutdoors, niagara falls, waterfall, river\noutdoors, machu picchu, ruins, mountain\noutdoors, salar de uyuni, salt flats, reflection\noutdoors, sydney opera house, harbor, sailboat\noutdoors, uluru, desert, rock\nfloating island, sky, cloud, waterfall\nfloating island, garden, flower, cloud\nfloating castle, sky, cloud, bridge\nfloating city, tower, sky, cloud\nfloating island, forest, waterfall, sky\nfloating island, ruins, stone walkway, cloud\nunderwater city, underwater, architecture, fish\nunderwater city, castle, coral, underwater\nspace station, space, planet, star (sky)\nspacecraft interior, window, space, planet\nscience fiction, moon, crater, dome, space\nscience fiction, desert, planet, space\nscience fiction, canyon, rock, planet\nscience fiction, cave, crystal, glowing\nscience fiction, forest, mushroom, glowing\nscience fiction, ocean, planet, horizon\nspace station, asteroid, space, star (sky)\nspace elevator, science fiction, planet, space\nfloating island, ruins, space, star (sky)\nscience fiction, greenhouse, plant, window, planet\n"};
var OUTFIT_ORIGINAL_KEYS={"camisole, jeans, flats": "cardigan, camisole, jeans, flats, handbag", "camisole, pleated skirt, socks, loafers": "cardigan, camisole, pleated skirt, socks, loafers, handbag", "camisole, long skirt, sneakers": "cardigan, camisole, long skirt, sneakers, handbag", "camisole, pants, pumps": "cardigan, camisole, pants, pumps, handbag", "sweater, collared shirt, pleated skirt, loafers": "sweater, collared shirt, pleated skirt, loafers, shoulder bag", "sweater, collared shirt, jeans, sneakers": "sweater, collared shirt, jeans, sneakers, shoulder bag", "sweater, collared shirt, pants, oxfords": "sweater, collared shirt, pants, oxfords, shoulder bag", "sweater, collared shirt, miniskirt, pantyhose, ankle boots": "sweater, collared shirt, miniskirt, pantyhose, ankle boots, shoulder bag", "t-shirt, jeans, sneakers": "blazer, t-shirt, jeans, sneakers, belt, handbag", "t-shirt, pants, loafers": "blazer, t-shirt, pants, loafers, belt, handbag", "t-shirt, miniskirt, knee boots": "blazer, t-shirt, miniskirt, knee boots, belt, handbag", "t-shirt, long skirt, flats": "blazer, t-shirt, long skirt, flats, belt, handbag", "striped shirt, long sleeves, jeans, flats": "striped shirt, long sleeves, jeans, flats, shoulder bag", "striped shirt, long sleeves, pants, loafers": "striped shirt, long sleeves, pants, loafers, shoulder bag", "striped shirt, long sleeves, long skirt, sandals": "striped shirt, long sleeves, long skirt, sandals, shoulder bag", "striped shirt, long sleeves, denim shorts, sneakers": "striped shirt, long sleeves, denim shorts, sneakers, shoulder bag", "collared shirt, short sleeves, bubble skirt, sneakers": "collared shirt, short sleeves, bubble skirt, sneakers, handbag", "collared shirt, short sleeves, pleated skirt, sneakers": "collared shirt, short sleeves, pleated skirt, sneakers, handbag", "collared shirt, short sleeves, miniskirt, socks, loafers": "collared shirt, short sleeves, miniskirt, socks, loafers, handbag", "collared shirt, short sleeves, long skirt, sneakers": "collared shirt, short sleeves, long skirt, sneakers, handbag", "frilled shirt, jeans, pumps": "frilled shirt, jeans, pumps, earrings", "frilled shirt, long skirt, sandals": "frilled shirt, long skirt, sandals, earrings", "frilled shirt, miniskirt, mary janes": "frilled shirt, miniskirt, mary janes, earrings", "frilled shirt, pants, flats": "frilled shirt, pants, flats, earrings", "sweater, ribbed sweater, long skirt, sneakers": "sweater, ribbed sweater, long skirt, sneakers, necklace, shoulder bag", "sweater, ribbed sweater, long skirt, cowboy boots": "sweater, ribbed sweater, long skirt, cowboy boots, necklace, shoulder bag", "sweater, ribbed sweater, jeans, ankle boots": "sweater, ribbed sweater, jeans, ankle boots, necklace, shoulder bag", "sweater, ribbed sweater, denim shorts, sandals": "sweater, ribbed sweater, denim shorts, sandals, necklace, shoulder bag", "t-shirt, long skirt, sneakers": "jacket, leather jacket, t-shirt, long skirt, sneakers, belt, earrings", "t-shirt, jeans, ankle boots": "jacket, leather jacket, t-shirt, jeans, ankle boots, belt, earrings", "camisole, long skirt, sandals": "jacket, denim jacket, camisole, long skirt, sandals, shoulder bag", "camisole, pants, sneakers": "jacket, denim jacket, camisole, pants, sneakers, shoulder bag", "camisole, miniskirt, flats": "jacket, denim jacket, camisole, miniskirt, flats, shoulder bag", "camisole, denim shorts, sneakers": "jacket, denim jacket, camisole, denim shorts, sneakers, shoulder bag", "tank top, jeans, sandals": "tank top, jeans, sandals, necklace, handbag", "tank top, pants, flats": "tank top, pants, flats, necklace, handbag", "tank top, long skirt, sandals": "tank top, long skirt, sandals, necklace, handbag", "tank top, pleated skirt, sneakers": "tank top, pleated skirt, sneakers, necklace, handbag", "collared shirt, pleated skirt, loafers": "collared shirt, sweater vest, pleated skirt, loafers, belt, shoulder bag", "collared shirt, pants, oxfords": "collared shirt, sweater vest, pants, oxfords, belt, shoulder bag", "collared shirt, jeans, flats": "collared shirt, sweater vest, jeans, flats, belt, shoulder bag", "collared shirt, miniskirt, socks, mary janes": "collared shirt, sweater vest, miniskirt, socks, mary janes, belt, shoulder bag", "collared shirt, pants, loafers": "trench coat, collared shirt, pants, loafers, handbag", "collared shirt, long skirt, ankle boots": "trench coat, collared shirt, long skirt, ankle boots, handbag", "collared shirt, miniskirt, pantyhose, knee boots": "trench coat, collared shirt, miniskirt, pantyhose, knee boots, handbag", "blouse, jeans, pumps": "cropped jacket, blouse, jeans, pumps, earrings, handbag", "blouse, pants, pumps": "cropped jacket, blouse, pants, pumps, earrings, handbag", "blouse, pleated skirt, flats": "cropped jacket, blouse, pleated skirt, flats, earrings, handbag", "blouse, miniskirt, mary janes": "cropped jacket, blouse, miniskirt, mary janes, earrings, handbag", "off-shoulder shirt, long sleeves, long skirt, sandals": "off-shoulder shirt, long sleeves, long skirt, sandals, necklace", "off-shoulder shirt, long sleeves, jeans, pumps": "off-shoulder shirt, long sleeves, jeans, pumps, necklace", "off-shoulder shirt, long sleeves, miniskirt, knee boots": "off-shoulder shirt, long sleeves, miniskirt, knee boots, necklace", "off-shoulder shirt, long sleeves, pants, flats": "off-shoulder shirt, long sleeves, pants, flats, necklace", "hoodie, jeans, sneakers": "hoodie, jeans, sneakers, cap, backpack", "hoodie, cargo skirt, sneakers": "hoodie, cargo skirt, sneakers, cap, backpack", "hoodie, pleated skirt, sneakers": "hoodie, pleated skirt, sneakers, cap, backpack", "sweater, loose clothes, jeans, sneakers": "sweater, loose clothes, jeans, sneakers, shoulder bag", "sweater, loose clothes, long skirt, sneakers": "sweater, loose clothes, long skirt, sneakers, shoulder bag", "sweater, loose clothes, pants, sneakers": "sweater, loose clothes, pants, sneakers, shoulder bag", "sweater, loose clothes, miniskirt, socks, loafers": "sweater, loose clothes, miniskirt, socks, loafers, shoulder bag", "tank top, lowleg pants, jeans, sneakers": "jacket, tank top, lowleg pants, jeans, sneakers, belt, shoulder bag", "tank top, miniskirt, knee boots": "jacket, tank top, miniskirt, knee boots, belt, shoulder bag", "tank top, long skirt, flats": "jacket, tank top, long skirt, flats, belt, shoulder bag", "tank top, pants, loafers": "jacket, tank top, pants, loafers, belt, shoulder bag", "turtleneck sweater, pants, loafers": "turtleneck sweater, pants, loafers, earrings, handbag", "turtleneck sweater, long skirt, ankle boots": "turtleneck sweater, long skirt, ankle boots, earrings, handbag", "turtleneck sweater, jeans, flats": "turtleneck sweater, jeans, flats, earrings, handbag", "turtleneck sweater, miniskirt, pantyhose, knee boots": "turtleneck sweater, miniskirt, pantyhose, knee boots, earrings, handbag", "blouse, skirt, pumps": "suit jacket, blouse, skirt, pumps, brooch, handbag", "blouse, pleated skirt, loafers": "suit jacket, blouse, pleated skirt, loafers, brooch, handbag", "blouse, long skirt, flats": "suit jacket, blouse, long skirt, flats, brooch, handbag", "waistcoat, sleeveless, pants, sandals": "waistcoat, sleeveless, pants, sandals, belt, shoulder bag", "waistcoat, sleeveless, jeans, flats": "waistcoat, sleeveless, jeans, flats, belt, shoulder bag", "waistcoat, sleeveless, long skirt, loafers": "waistcoat, sleeveless, long skirt, loafers, belt, shoulder bag", "waistcoat, sleeveless, shorts, socks, loafers": "waistcoat, sleeveless, shorts, socks, loafers, belt, shoulder bag", "blouse, see-through sleeves, camisole, long skirt, pumps": "blouse, see-through sleeves, camisole, long skirt, pumps, necklace, handbag", "blouse, see-through sleeves, camisole, pants, pumps": "blouse, see-through sleeves, camisole, pants, pumps, necklace, handbag", "blouse, see-through sleeves, camisole, jeans, flats": "blouse, see-through sleeves, camisole, jeans, flats, necklace, handbag", "blouse, see-through sleeves, camisole, pleated skirt, sandals": "blouse, see-through sleeves, camisole, pleated skirt, sandals, necklace, handbag", "camisole, jeans, sandals": "camisole, collared shirt, open shirt, jeans, sandals, shoulder bag", "camisole, pants, flats": "camisole, collared shirt, open shirt, pants, flats, shoulder bag", "crop top, jeans, sneakers": "crop top, jeans, sneakers, belt, shoulder bag", "crop top, cargo skirt, sneakers": "crop top, cargo skirt, sneakers, belt, shoulder bag", "crop top, long skirt, sandals": "crop top, long skirt, sandals, belt, shoulder bag", "crop top, denim shorts, high tops": "crop top, denim shorts, high tops, belt, shoulder bag", "aran sweater, jeans, ankle boots": "aran sweater, coat, jeans, ankle boots, scarf, handbag", "aran sweater, long skirt, boots": "aran sweater, coat, long skirt, boots, scarf, handbag", "aran sweater, pants, loafers": "aran sweater, coat, pants, loafers, scarf, handbag", "aran sweater, miniskirt, pantyhose, knee boots": "aran sweater, coat, miniskirt, pantyhose, knee boots, scarf, handbag", "turtleneck sweater, jeans, ankle boots": "peacoat, turtleneck sweater, jeans, ankle boots, scarf, gloves", "turtleneck sweater, pleated skirt, pantyhose, loafers": "peacoat, turtleneck sweater, pleated skirt, pantyhose, loafers, scarf, gloves", "turtleneck sweater, pants, oxfords": "peacoat, turtleneck sweater, pants, oxfords, scarf, gloves", "turtleneck sweater, long skirt, boots": "peacoat, turtleneck sweater, long skirt, boots, scarf, gloves", "sweater, jeans, sneakers": "duffel coat, sweater, jeans, sneakers, scarf, handbag", "sweater, plaid skirt, pantyhose, loafers": "duffel coat, sweater, plaid skirt, pantyhose, loafers, scarf, handbag", "sweater, pants, ankle boots": "duffel coat, sweater, pants, ankle boots, scarf, handbag", "sweater, long skirt, boots": "duffel coat, sweater, long skirt, boots, scarf, handbag", "turtleneck sweater, jeans, knee boots": "poncho, turtleneck sweater, jeans, knee boots, handbag", "collared shirt, plaid skirt, socks, mary janes": "collared shirt, necktie, blazer, plaid skirt, socks, mary janes, shoulder bag", "collared shirt, jeans, sneakers": "collared shirt, necktie, blazer, jeans, sneakers, shoulder bag", "dress shirt, long sleeves, pants, pumps": "dress shirt, long sleeves, pants, pumps, belt, earrings", "dress shirt, long sleeves, jeans, flats": "dress shirt, long sleeves, jeans, flats, belt, earrings", "dress shirt, long sleeves, long skirt, sandals": "dress shirt, long sleeves, long skirt, sandals, belt, earrings", "dress shirt, long sleeves, pleated skirt, loafers": "dress shirt, long sleeves, pleated skirt, loafers, belt, earrings", "sleeveless turtleneck, ribbed sweater, long skirt, sandals": "sleeveless turtleneck, ribbed sweater, long skirt, sandals, necklace, handbag", "sleeveless turtleneck, ribbed sweater, jeans, flats": "sleeveless turtleneck, ribbed sweater, jeans, flats, necklace, handbag", "sleeveless turtleneck, ribbed sweater, shorts, loafers": "sleeveless turtleneck, ribbed sweater, shorts, loafers, necklace, handbag", "sleeveless turtleneck, ribbed sweater, pants, sandals": "sleeveless turtleneck, ribbed sweater, pants, sandals, necklace, handbag", "t-shirt, pleated skirt, sneakers": "t-shirt, pleated skirt, sneakers, shoulder bag", "t-shirt, bubble skirt, sneakers": "t-shirt, bubble skirt, sneakers, shoulder bag", "t-shirt, miniskirt, sneakers": "t-shirt, miniskirt, sneakers, shoulder bag", "dress, sleeveless dress, spaghetti strap, flats": "dress, sleeveless dress, spaghetti strap, cardigan, flats, handbag", "dress, sleeveless dress, spaghetti strap, ankle boots": "dress, sleeveless dress, spaghetti strap, jacket, leather jacket, ankle boots, shoulder bag", "dress, sleeveless dress, spaghetti strap, pumps": "dress, sleeveless dress, spaghetti strap, blazer, pumps, earrings", "dress, sleeveless dress, spaghetti strap, shirt, sneakers": "dress, sleeveless dress, spaghetti strap, shirt, open shirt, sneakers, shoulder bag", "dress, floral print, sandals": "dress, floral print, sandals, straw hat, handbag", "dress, floral print, flats": "dress, floral print, cardigan, flats, necklace", "dress, floral print, sneakers": "dress, floral print, jacket, denim jacket, sneakers, shoulder bag", "dress, floral print, ankle boots": "dress, floral print, ankle boots, belt, shoulder bag", "dress, collared dress, buttons, loafers": "dress, collared dress, buttons, belt, loafers, handbag", "dress, collared dress, buttons, sneakers": "dress, collared dress, buttons, sneakers, shoulder bag", "dress, collared dress, buttons, ankle boots": "dress, collared dress, buttons, trench coat, ankle boots, handbag", "dress, collared dress, buttons, sandals": "dress, collared dress, buttons, sandals, straw hat, handbag", "sweater dress, knee boots": "sweater dress, knee boots, handbag", "sweater dress, ankle boots": "sweater dress, coat, ankle boots, scarf", "sweater dress, flats": "sweater dress, flats, necklace, shoulder bag", "sweater dress, sneakers": "sweater dress, sneakers, shoulder bag", "dress, frilled dress, mary janes, socks": "dress, frilled dress, mary janes, socks, hair ribbon", "dress, frilled dress, sandals": "dress, frilled dress, sandals, earrings, handbag", "dress, frilled dress, flats": "dress, frilled dress, cardigan, flats, handbag", "dress, frilled dress, sneakers": "dress, frilled dress, jacket, sneakers, shoulder bag", "dress, long dress, pumps": "dress, long dress, pumps, necklace, earrings", "dress, long dress, high heels": "dress, long dress, stole, high heels, handbag", "dress, long dress, halterneck, sandals": "dress, long dress, halterneck, sandals, bracelet", "dress, long dress, off shoulder, pumps": "dress, long dress, off shoulder, pumps, necklace", "sundress, sandals": "sundress, sandals, straw hat, shoulder bag", "sundress, flats": "sundress, cardigan, flats, handbag", "sundress, sneakers": "sundress, jacket, denim jacket, sneakers, shoulder bag", "sundress, cross-laced sandals": "sundress, cross-laced sandals, necklace, handbag", "dress, short dress, knee boots": "dress, short dress, blazer, knee boots, handbag", "dress, short dress, mary janes, socks": "dress, short dress, cardigan, mary janes, socks", "dress, short dress, ankle boots": "dress, short dress, jacket, leather jacket, ankle boots, shoulder bag", "dress, short dress, flats": "dress, short dress, flats, hair ribbon, necklace", "pink shirt, pants, pumps": "pink shirt, red cardigan, pants, pumps, red-framed eyewear, handbag", "white shirt, white pants, black sandals, socks": "white shirt, white pants, leather jacket, belt, black sandals, socks", "white shirt, sleeveless shirt, blouse, see-through, red pants, pumps": "white shirt, sleeveless shirt, blouse, see-through, red pants, pumps, necklace", "pink shirt, collared shirt, skirt, burgundy skirt, pumps": "pink shirt, collared shirt, skirt, burgundy skirt, pumps, handbag", "cropped hoodie, leggings, ankle socks, sneakers": "hoodie, bike shorts, socks, sneakers, cap, backpack", "sports bra, yoga pants, barefoot": "jacket, sportswear, sweatpants, sneakers, cap, shoulder bag", "tennis uniform, sleeveless shirt, pleated skirt, sneakers": "jacket, sportswear, long skirt, sneakers, cap, shoulder bag", "volleyball uniform, short shorts, knee pads, sneakers": "jacket, sportswear, shorts, socks, sneakers, cap, shoulder bag", "cheerleader, crop top, pleated skirt, sneakers": "jacket, sportswear, pleated skirt, sneakers, cap, shoulder bag", "print shirt, high-waist shorts, ankle socks, sneakers": "graphic t-shirt, parachute pants, high tops", "polo shirt, denim skirt, hair ribbon, sneakers": "rugby shirt, color block, denim skirt, sneakers", "lace shirt, camisole, high-waist skirt, ankle boots": "mesh-sleeve top, lined torso, cargo pants, combat boots", "tied shirt, denim shorts, hair scarf, sandals": "baseball jersey, short sleeves, denim bermuda shorts, sneakers", "cropped sweater, puffy sleeves, leggings, sneakers": "cropped sweatshirt, balloon sleeves, tapered joggers, sneakers", "sports bra, leggings, sneakers": "sportswear, racerback top, flared leggings, running shoes", "track uniform, crop top, short shorts, sneakers": "sportswear, short-sleeved jersey, track shorts, sneakers", "tennis uniform, polo shirt, pleated skirt, wristband, sneakers": "sportswear, fitted long-sleeve top, tennis skirt, sneakers", "tank top, short shorts, ankle socks, sneakers": "sportswear, tank top, running shorts, sneakers", "sleeveless hoodie, crop top, leggings, sneakers": "sportswear, zip-front fitted top, track pants, sneakers", "polo shirt, miniskirt, kneehighs, sneakers": "sportswear, sleeveless polo shirt, golf skirt, athletic shoes", "ballet, leotard, tutu, ballet slippers": "sportswear, leotard, opaque tights, ballet slippers", "figure skating dress, gradient dress, ice skates": "sportswear, long-sleeved unitard, geometric panels, sneakers", "rhythmic gymnastics, sleeveless leotard, hair ribbon, gymnastics ribbon": "sportswear, cycling jersey, knee-length cycling shorts, athletic shoes", "dancer, off-shoulder shirt, layered skirt, ankle ribbon": "sportswear, dance top, harem pants, jazz shoes", "gothic dress, sailor collar, long sleeves, flared knee-length skirt, mary janes": "gothic dress, sailor collar, long sleeves, flared knee-length skirt, combat boots", "chef hat, frilled apron, gingham dress, flats": "chef uniform, double-breasted shirt, checked trousers, clogs", "beret, blouse, suspender skirt, ribbon, loafers": "mechanic uniform, short-sleeved coveralls, front zipper, work boots", "yume kawaii, star print, layered skirt, platform footwear": "astronaut flight suit, fitted coveralls, ribbed panels, boots", "idol clothes, corset, frilled skirt, knee boots": "marching band uniform, fitted high-collar top, decorative buttons, straight trousers, boots", "pillbox hat, collared shirt, neck ribbon, pencil skirt, pumps": "hotel staff uniform, fitted button-front tunic, short sleeves, tapered trousers, loafers", "lab coat, sleeveless dress, pantyhose, pumps": "laboratory uniform, stand-collar scrub top, matching straight-leg pants, sneakers"};
var BASIC_OUTFIT_KEYS={"off-shoulder_sweater": "armor", "sailor_dress": "military_uniform", "lace_dress": "tuxedo", "yoga_pants": "track_suit", "volleyball_uniform": "gym_uniform", "tennis_uniform": "sportswear"};
function loadBuiltins(){CATS.forEach(function(c){var raw='';try{raw=AndroidNovelAI.loadRandomAsset(c.file)||''}catch(e){}BUILTIN[c.key]=parseText(c.key,raw)});
 BUILTIN.outfits.forEach(function(e){if(BASIC_OUTFIT_KEYS[e.prompt])e.builtinKey=BASIC_OUTFIT_KEYS[e.prompt]});
 var raw2='';try{raw2=AndroidNovelAI.loadRandomAsset('characters2.tsv')||''}catch(e){}BUILTIN2.characters=parseText('characters',raw2,true);[['outfits','outfit-coordinates-2026.txt'],['locations','location-dates-scenery.txt']].forEach(function(pair){var raw='';try{raw=AndroidNovelAI.loadRandomAsset(pair[1])||''}catch(e){}BUILTIN2[pair[0]]=parseText(pair[0],raw||BUNDLE_TEXT_FALLBACK[pair[1]]||'');if(pair[0]==='outfits')BUILTIN2.outfits.forEach(function(e){if(OUTFIT_ORIGINAL_KEYS[key(e.prompt)])e.builtinKey=OUTFIT_ORIGINAL_KEYS[key(e.prompt)]})});BUILTIN2.characters.forEach(function(entry){if(entry.builtinKey){CHARACTER_ALIASES[key(entry.prompt)]=entry.builtinKey;CHARACTER_ALIASES[entry.builtinKey]=entry.builtinKey}})}
function normalizeGroup(category,g,i){var entries=(g&&Array.isArray(g.entries)?g.entries:[]).map(function(e,n){var x=typeof e==='string'?{prompt:e}:e||{},p=String(x.prompt||'').trim().slice(0,500);if(!p||(category==='characters'&&NAICharacterExclusions.isExcluded(p)))return null;var r={id:String(x.id||category+'_'+n),prompt:p};if(category==='characters')r.copyright=String(x.copyright||'').trim().slice(0,120);return r}).filter(Boolean);return{id:String(g&&g.id||('legacy_'+category+'_'+i)),name:String(g&&g.name||'사용자 그룹').slice(0,50),enabled:!g||g.enabled!==false,entries:dedupe(entries)}}
// Pool snapshots live only in memory. Normalization belongs to library changes,
// not to every category lookup in each character slot.
var normalizedGroups=Object.create(null), cachedPools=Object.create(null), poolSettings=null;
var filteredCharacters=null;
function clearPools(){
 cachedPools=Object.create(null);
 filteredCharacters=null;
}
function resetLibrary(){
 normalizedGroups=Object.create(null);
 clearPools();
 ensure();
}
function ensure(){if(!state.autoSettings||typeof state.autoSettings!=='object')state.autoSettings={};var a=state.autoSettings;if(!a.enabled||typeof a.enabled!=='object')a.enabled={};if(!a.builtinEnabled||typeof a.builtinEnabled!=='object')a.builtinEnabled={};if(!a.builtin2Enabled||typeof a.builtin2Enabled!=='object')a.builtin2Enabled={};if(typeof a.builtin2Enabled.characters!=='boolean')a.builtin2Enabled.characters=true;['outfits','locations','actions'].forEach(function(c){if(typeof a.builtin2Enabled[c]!=='boolean')a.builtin2Enabled[c]=false});if(!a.builtinRemoved||typeof a.builtinRemoved!=='object')a.builtinRemoved={};if(!a.builtinEdits||typeof a.builtinEdits!=='object')a.builtinEdits={};['builtinGroupNames','builtinGroupRemoved','entryDisabled','builtinGroupAdded'].forEach(function(k){if(!a[k]||typeof a[k]!=='object'||Array.isArray(a[k]))a[k]={}});CATS.forEach(function(c){if(typeof a.enabled[c.key]!=='boolean')a.enabled[c.key]=true;if(typeof a.builtinEnabled[c.key]!=='boolean')a.builtinEnabled[c.key]=true});if(!Array.isArray(a.copyrightFilter))a.copyrightFilter=[];a.copyrightSearch=String(a.copyrightSearch||'').slice(0,300);a.lastPrompt=String(a.lastPrompt||'');a.lastSelections=a.lastSelections||{};a.interval=Math.max(.5,Math.min(60,Number(a.interval)||2));a.jitter=Math.max(0,Math.min(a.interval-.1,a.jitter==null?.5:Number(a.jitter)||0));a.count=Math.max(1,Math.min(9999,parseInt(a.count,10)||50));a.infinite=!!a.infinite;var old=state.autoLibrary;if(!old||old.version!==2){var gs={};CATS.forEach(function(c){gs[c.key]=[];if(old&&Array.isArray(old[c.key])&&old[c.key].length)gs[c.key].push(normalizeGroup(c.key,{name:'이전 데이터',entries:old[c.key]},0))});state.autoLibrary={version:2,groups:gs}}
 if(poolSettings!==a){clearPools();poolSettings=a}
 var groups=state.autoLibrary.groups;
 CATS.forEach(function(c){
  var k=c.key;
  if(groups[k] && normalizedGroups[k]===groups[k])return;
  groups[k]=(Array.isArray(groups[k])?groups[k]:[]).slice(0,100).map(function(g,i){return normalizeGroup(k,g,i)});
  normalizedGroups[k]=groups[k];
  delete cachedPools[k];
 });
}
function persistLibrary(){
 resetLibrary();
 if(window.NAITagAutocomplete) NAITagAutocomplete.invalidateLibrary();
 return persist();
}
function persist(){if(window.NAIDraft){NAIDraft.mark();return NAIDraft.flush()}return false}
function builtinEntries(category,groupId,entries){
 var settings=state.autoSettings,removed=settings.builtinRemoved[category]||[],edits=(settings.builtinEdits[category]||{})[groupId]||{};
 // A user edit on a retired preset still belongs to its owner. Keep only
 // actual edits, with their own toggles, separate from the new defaults.
 if(groupId==='outfitCatalog'){
  Object.keys(edits).forEach(function(id){
   var name=id.slice('outfitCatalog:'.length), old=NAIOutfits.previousText(name);
   var custom=edits[id]&&edits[id].prompt;
   if(!old||typeof custom!=='string'||!custom.trim()||key(custom)===key(old))return;
   if(entries.some(function(e){return e.id===id}))return;
   entries=entries.concat({id:id,builtinKey:id,label:name+' · 직접 수정',prompt:custom});
  });
 }
 var additions=(settings.builtinGroupAdded[category]||{})[groupId];
 if(Array.isArray(additions))entries=(entries||[]).concat(normalizeGroup(category,{entries:additions},0).entries.map(function(entry){return Object.assign({},entry,{builtinKey:'added:'+entry.id})}));
 return(entries||[]).filter(function(entry){return removed.indexOf(entry.builtinKey||key(entry.prompt))<0}).map(function(entry){
  var originalKey=entry.builtinKey||key(entry.prompt),edit=edits[originalKey],result=Object.assign({},entry,{builtinKey:originalKey});
  if(edit&&typeof edit.prompt==='string'&&edit.prompt.trim()){
   result.prompt=edit.prompt.trim().slice(0,500);
   if(category==='characters')result.copyright=String(edit.copyright||'').trim().slice(0,120);
   // An unchanged save of an old default must not override its replacement.
   if(groupId==='outfitCatalog'&&result.prompt===NAIOutfits.previousText(entry.label))result.prompt=entry.prompt;
   if((groupId==='builtin2'||category==='outfits')&&entry.builtinKey&&key(result.prompt)===entry.builtinKey&&key(result.copyright)===key(entry.copyright))result.prompt=entry.prompt;
  }
  result.enabled=!entryIsDisabled(category,groupId,originalKey);
  return result;
 });
}
function entryIsDisabled(category,groupId,entryKey){var byGroup=state.autoSettings.entryDisabled[category]||{},disabled=byGroup[groupId];return Array.isArray(disabled)&&disabled.indexOf(entryKey)>=0}
// Reuse the autocomplete source, never serialize a second copy in user groups.
function catalogEntries(prefix, source) {
  return source.catalog.map(function (item) {
    var id = prefix + ':' + item.name;
    return { id:id, builtinKey:id, label:item.name, prompt:item.text };
  });
}
// Preserve the existing outfit group id, enabled flag and per-row overrides.
var catalogs = Object.create(null);
function registerCatalog(category, groupId, name, source, defaultEnabled) {
  catalogs[category] = { id:groupId, name:name, source:source, defaultEnabled:defaultEnabled,
    entries:catalogEntries(groupId, source) };
}
registerCatalog('outfits', 'outfitCatalog', '한글 의상 도감', NAIOutfits, true);
Object.keys(NAISceneCatalogs).forEach(function (category) {
  var group = NAISceneCatalogs[category];
  registerCatalog(category, category+'Catalog', group.name, group.source, false);
});
BUILTIN2.actions = catalogEntries('poseCatalog', NAIPoseCatalog);
function builtinGroups(category){
 var a=state.autoSettings,names=a.builtinGroupNames[category]||{},removed=a.builtinGroupRemoved[category]||{},result=[];
 if(removed.builtin!==true)result.push({id:'builtin',name:String(names.builtin||'기본 제공'),enabled:a.builtinEnabled[category],builtin:true,entries:builtinEntries(category,'builtin',BUILTIN[category])});
 if(BUILTIN2[category]&&removed.builtin2!==true)result.push({id:'builtin2',name:String(names.builtin2||({characters:'기본 2',outfits:'의상 코디 모음',actions:'캐릭터 포즈',locations:'데이트·명소·풍경 모음'})[category]),enabled:a.builtin2Enabled[category],builtin:true,entries:builtinEntries(category,'builtin2',BUILTIN2[category])});
 var catalog = catalogs[category];
 if(catalog && removed[catalog.id]!==true) {
   var flag = a.builtinEnabled[catalog.id];
   result.push({id:catalog.id, name:String(names[catalog.id]||catalog.name), builtin:true,
     enabled:typeof flag==='boolean' ? flag : catalog.defaultEnabled,
     entries:builtinEntries(category,catalog.id,catalog.entries)});
 }
 return result;
}
function groups(category){
 ensure();
 var result=builtinGroups(category);
 state.autoLibrary.groups[category].forEach(function(g){g.entries.forEach(function(e){e.enabled=!entryIsDisabled(category,g.id,e.id)});result.push(g)});return result;
}
function setEntryEnabled(category,groupId,entryId,enabled){
 var g=groups(category).find(function(x){return x.id===groupId}),e=g&&g.entries.find(function(x){return x.id===entryId});if(!e)return false;
 var byCategory=state.autoSettings.entryDisabled[category]||(state.autoSettings.entryDisabled[category]={}),disabled=Array.isArray(byCategory[groupId])?byCategory[groupId].slice():[],entryKey=g.builtin?(e.builtinKey||key(e.prompt)):e.id;
 disabled=disabled.filter(function(value){return value!==entryKey});if(enabled!==true)disabled.push(entryKey);byCategory[groupId]=disabled;clearPools();persist();return true;
}
function renameLibraryGroup(category,groupId,name){
 var g=groups(category).find(function(x){return x.id===groupId});name=String(name||'').trim().slice(0,50);if(!g||!name)return false;
 if(g.builtin){var names=state.autoSettings.builtinGroupNames[category]||(state.autoSettings.builtinGroupNames[category]={});names[groupId]=name}else g.name=name;
 persist();return true;
}
function deleteLibraryGroup(category,groupId){
 var g=groups(category).find(function(x){return x.id===groupId});if(!g)return false;
 if(g.builtin){var removed=state.autoSettings.builtinGroupRemoved[category]||(state.autoSettings.builtinGroupRemoved[category]={});removed[groupId]=true}else state.autoLibrary.groups[category]=state.autoLibrary.groups[category].filter(function(x){return x.id!==groupId});
 if(selectedGroups[category]===groupId)delete selectedGroups[category];persistLibrary();return true;
}
function activePool(category){
 if(poolSettings===state.autoSettings && normalizedGroups[category]===state.autoLibrary.groups[category] &&
    cachedPools[category])return cachedPools[category];
 var all=[],seen=Object.create(null);
 groups(category).forEach(function(g){if(!g.enabled)return;g.entries.forEach(function(entry){
  if(entry.enabled===false)return;
  var promptKey=key(entry.prompt),k=category==='characters'?(CHARACTER_ALIASES[promptKey]||promptKey):promptKey;if(!k)return;
  if(Object.prototype.hasOwnProperty.call(seen,k)){
   var at=seen[k];
   // Prefer the qualified Basic 2 spelling when both built-in groups contain the same character.
   if(g.id==='builtin2'&&entry.builtinKey===key(all[at].prompt)&&entry.prompt!==all[at].prompt)all[at]=Object.assign({},entry);
   return;
  }
  seen[k]=all.length;all.push(Object.assign({},entry));
 })});cachedPools[category]=all;return all;
}
function workKey(v){return key(v)||'__original__'}
// Use all existing groups, including groups excluded from random generation.
var workPickerTarget='';
function existingWorks(){
 var names=new Map();
 groups('characters').forEach(function(g){g.entries.forEach(function(e){var label=String(e.copyright||'').trim();if(label&&!names.has(key(label)))names.set(key(label),label)})});
 var order=Array.isArray(state.autoSettings.workPickerOrder)?state.autoSettings.workPickerOrder:[];
 return Array.from(names.values()).sort(function(a,b){var ai=order.indexOf(key(a)),bi=order.indexOf(key(b));if(ai>=0||bi>=0)return (ai<0?order.length:ai)-(bi<0?order.length:bi);return a.localeCompare(b)});
}
function moveWork(label,direction){
 var labels=existingWorks(),index=labels.findIndex(function(value){return key(value)===key(label)});
 if(index<0)return;var next=direction==='top'?0:Math.max(0,Math.min(labels.length-1,index+direction));
 if(index===next)return;labels.splice(next,0,labels.splice(index,1)[0]);
 state.autoSettings.workPickerOrder=labels.map(key);persist();renderWorkChoices();
}
function renderWorkChoices(){
 var search=key(q('#autoWorkSearch').value),labels=existingWorks().filter(function(label){return key(label).indexOf(search)>=0}),list=q('#autoWorkChoices');
 list.innerHTML=labels.map(function(label,i){return '<div class="auto-work-choice-row"><button type="button" data-work-choice="'+i+'">'+esc(label)+'</button><button type="button" data-work-top="'+i+'" aria-label="'+esc(label)+' 맨 위로" title="맨 위로">⇈</button><button type="button" data-work-up="'+i+'" aria-label="'+esc(label)+' 위로" title="위로">↑</button><button type="button" data-work-down="'+i+'" aria-label="'+esc(label)+' 아래로" title="아래로">↓</button></div>'}).join('')||'<p class="auto-empty-list">일치하는 작품명이 없습니다. 입력칸에 직접 입력할 수 있습니다.</p>';
 Array.prototype.forEach.call(list.querySelectorAll('[data-work-choice]'),function(button){
  button.onclick=function(){
   var target=q('#'+workPickerTarget);
   target.value=labels[Number(button.dataset.workChoice)];
   q('#autoWorkPickerModal').classList.add('hidden');
   if(workPickerTarget==='autoDataCopyright'){
    state.autoSettings.characterAddWork=target.value;
    state.autoSettings.searchByPickedWork=true;
    setEntrySearch(target.value);
    persist();
    renderFullList();
   }
  };
 });
 ['top','up','down'].forEach(function(action){Array.prototype.forEach.call(list.querySelectorAll('[data-work-'+action+']'),function(button){button.onclick=function(){moveWork(labels[Number(button.getAttribute('data-work-'+action))],action==='top'?'top':action==='up'?-1:1)}})});
}
function openWorkPicker(target){workPickerTarget=target;q('#autoWorkSearch').value='';renderWorkChoices();q('#autoWorkPickerModal').classList.remove('hidden');if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}
function works(){var m={};activePool('characters').forEach(function(e){var k=workKey(e.copyright);if(!m[k])m[k]={key:k,label:k==='__original__'?'저작권 없음 / 오리지널':e.copyright,count:0};m[k].count++});return Object.keys(m).map(function(k){return m[k]}).sort(function(a,b){return a.label.localeCompare(b.label)})}
function characterPool(){
 var p=activePool('characters'),f=state.autoSettings.copyrightFilter;
 if(!f.length)return p;
 var filter=JSON.stringify(f);
 if(filteredCharacters && filteredCharacters.pool===p && filteredCharacters.filter===filter)return filteredCharacters.rows;
 var allowed=new Set(f),rows=p.filter(function(e){return allowed.has(workKey(e.copyright))});
 filteredCharacters={pool:p,filter:filter,rows:rows};
 return rows;
}
function setCopyright(keys){var valid=works().map(function(x){return x.key});state.autoSettings.copyrightFilter=(keys||[]).map(workKey).filter(function(k,i,a){return valid.indexOf(k)>=0&&a.indexOf(k)===i});state.autoSettings.copyrightSearch=works().filter(function(x){return state.autoSettings.copyrightFilter.indexOf(x.key)>=0}).map(function(x){return x.label}).join(', ');persist()}
function applySearch(raw){var terms=String(raw||'').split(/[,;\n]+/).map(key).filter(Boolean);if(!terms.length)return{ok:false,message:'검색할 작품명을 입력해 주세요.'};var found=[];works().forEach(function(w){var l=key(w.label).replace(/[\s:_-]/g,'');terms.forEach(function(t){t=t.replace(/[\s:_-]/g,'');if(l.indexOf(t)>=0||t.indexOf(l)>=0)found.push(w.key)})});found=found.filter(function(x,i,a){return a.indexOf(x)===i});if(!found.length)return{ok:false,message:'일치하는 작품이 없습니다.'};setCopyright(found);return{ok:true,labels:works().filter(function(w){return found.indexOf(w.key)>=0}).map(function(w){return w.label}),characterCount:characterPool().length}}
function choose(a,r){if(!a.length)return null;var n=Number((r||Math.random)());return a[Math.floor(Math.max(0,Math.min(.999999,isFinite(n)?n:0))*a.length)]}
function categoryByKey(value){return CATS.find(function(c){return c.key===value})||null}
function selectedRandomCategories(character){var list=Array.isArray(character&&character.randomCategories)?character.randomCategories:[];return list.filter(function(value,index,values){return!!categoryByKey(value)&&values.indexOf(value)===index})}
function selectedSequentialCategories(character){var selected=selectedRandomCategories(character),list=Array.isArray(character&&character.randomSequentialCategories)?character.randomSequentialCategories:[];return list.filter(function(value,index,values){return selected.indexOf(value)>=0&&values.indexOf(value)===index})}
// Transform only the drawn tag. Keep the catalog, filters and fixed prompt intact.
function cosplayPrompt(prompt) {
  var parts = prompt.split(',');
  var index = parts.findIndex(function (part) {
    return part.trim() && !/^(?:(?:\d+|multiple )?(?:girls?|boys?)|solo|female|male)$/i.test(part.trim());
  });
  if (index < 0) return prompt;
  parts[index] = parts[index].replace(/((?:::|[}\]])*\s*)$/, function (ending, _, offset, raw) {
    var tag = raw.slice(0, offset);
    return (/\(cosplay\)$/i.test(tag) ? '' : ' (cosplay)') + ending;
  });
  return parts.join(',');
}
function effectiveCategories(character) {
  return selectedRandomCategories(character).filter(function (category) {
    return !(character.randomCosplay && category === 'outfits');
  });
}
function generateRandom(r,sequenceIndex){ensure();if(window.NAICharacters)NAICharacters.normalizeState();var results=[],sequentialRun=Number.isFinite(Number(sequenceIndex)),position=Math.max(0,Math.floor(Number(sequenceIndex)||0));state.characters.forEach(function(character,index){if(character.randomEnabled!==true)return;var selections={},parts=[],sequential=selectedSequentialCategories(character);effectiveCategories(character).forEach(function(category){var pool=category==='characters'?characterPool():activePool(category),e=sequentialRun&&sequential.indexOf(category)>=0&&pool.length?pool[position%pool.length]:choose(pool,r);if(e){
    var prompt=character.randomCosplay&&category==='characters'?cosplayPrompt(e.prompt):e.prompt;
    selections[category]=prompt;parts.push(prompt);
  }});character.randomPrompt=parts.join(', ');if(window.NAICharacters){NAICharacters.syncPositive(character);NAICharacters.refreshRandomPrompt(index)}else character.positive=[character.fixedPrompt,character.randomPrompt].filter(Boolean).join(', ');results.push({index:index,characterNumber:index+1,prompt:character.randomPrompt,selections:selections})});state.autoSettings.lastCharacterSelections=results;state.autoSettings.lastSelections=results.length?results[0].selections:{};state.autoSettings.lastPrompt=results.length?results[0].prompt:'';if(!run.active)persist();return{prompt:results.map(function(x){return x.prompt}).filter(Boolean).join(' | '),selections:results,characters:results}}
function setCategoryEnabled(c,v){if(!CATS.some(function(x){return x.key===c}))return false;state.autoSettings.enabled[c]=v===true;persist();return true}
function previewCategories(){ensure();return CATS.filter(function(c){return state.autoSettings.enabled[c.key]===true})}
function generatePreviewRandom(r){ensure();var selections={},parts=[];previewCategories().forEach(function(c){var e=choose(c.key==='characters'?characterPool():activePool(c.key),r);if(e){selections[c.key]=e.prompt;parts.push(e.prompt)}});state.autoSettings.lastSelections=selections;state.autoSettings.lastPrompt=parts.join(', ');persist();return{prompt:state.autoSettings.lastPrompt,selections:selections,categories:previewCategories().map(function(c){return c.key})}}
function addCharacter(){var p=String(state.autoSettings.lastPrompt||'').trim();if(!p)return{ok:false,reason:'empty'};var limit=String(state.model).indexOf('V4.5')>=0?6:32;if(state.characters.length>=limit)return{ok:false,reason:'limit',limit:limit};var value={positive:p,fixedPrompt:p,randomPrompt:'',randomEnabled:false,randomCategories:[],randomSequentialCategories:[],negative:'',x:.5,y:.5};state.characters.push(window.NAICharacters?NAICharacters.normalizeCharacter(value):value);state.currentCharacterIndex=state.characters.length-1;persist();return{ok:true}}
function renderPreview(){ensure();var enabled=previewCategories(),selections=state.autoSettings.lastSelections||{},picker=q('#autoPreviewCategoryPicker');picker.innerHTML=CATS.map(function(c){var count=c.key==='characters'?characterPool().length:activePool(c.key).length;return'<label class="auto-preview-category-option"><input type="checkbox" data-preview-category="'+c.key+'"'+(state.autoSettings.enabled[c.key]?' checked':'')+'><span>'+c.label+'</span><small>'+count+'</small></label>'}).join('');picker.onchange=function(e){var target=e.target||{},category=target.dataset&&target.dataset.previewCategory;if(!categoryByKey(category))return;setCategoryEnabled(category,target.checked===true);generatePreviewRandom();renderPreview()};q('#autoPreviewCategoryList').innerHTML=enabled.length?enabled.map(function(c){var prompt=selections[c.key]||'';return'<div class="auto-preview-category-row'+(prompt?'':' off')+'"><b>'+c.label+'</b><span>'+esc(prompt||'사용할 데이터 없음')+'</span></div>'}).join(''):'<div class="auto-preview-category-row off"><b>안내</b><span>미리볼 분류를 하나 이상 체크해 주세요.</span></div>';q('#autoPreviewFullText').textContent=state.autoSettings.lastPrompt||'선택한 분류에서 사용할 데이터를 찾지 못했습니다.';q('#addAutoCharacterFromPreview').disabled=!state.autoSettings.lastPrompt}
function openPreview(){generatePreviewRandom();renderPreview();q('#autoPreviewModal').classList.remove('hidden')}
function closePreview(){q('#autoPreviewModal').classList.add('hidden')}
function filterSummary(){return state.autoSettings.copyrightFilter.length?(state.autoSettings.copyrightSearch+' · '+characterPool().length+'명'):('필터 없음 · 전체 캐릭터 '+activePool('characters').length+'명')}
function progressText(){if(!run.active)return'';return'<strong>'+notificationStatus()+'</strong><small>'+run.completed+' / '+(state.autoSettings.infinite?'∞':run.target)+' 완료</small>'}
function renderPanel4(){ensure();var a=state.autoSettings,cats=CATS.map(function(c){var n=c.key==='characters'?characterPool().length:activePool(c.key).length;return'<button class="auto-category-shortcut" data-manage-category="'+c.key+'"><span>'+c.label+'</span><small>'+n+'</small></button>'}).join('');return'<div class="auto-settings"><div class="auto-settings-head"><div><h1>4. 자동생성 설정</h1><p>캐릭터별 랜덤 프롬프트 설정으로 매회 새 조합을 생성합니다.</p></div><button id="openAutoDataEditor" class="auto-small-button">데이터 관리</button></div><div class="auto-settings-scroll"><section class="auto-card"><div class="auto-section-title"><strong>랜덤 데이터 관리</strong><small>분류를 누르면 해당 데이터 관리 화면으로 이동합니다.</small></div><div class="auto-category-grid">'+cats+'</div></section><section class="auto-card"><div class="auto-filter-head"><div class="auto-section-title"><strong>캐릭터 작품 필터</strong><small>쉼표로 여러 작품을 함께 검색할 수 있습니다.</small></div><button id="openCopyrightList" class="auto-list-button">작품 목록</button></div><div class="auto-search-row"><input id="copyrightSearch" value="'+esc(a.copyrightSearch)+'" placeholder="예: blue archive, touhou"><button id="applyCopyrightSearch" class="action">'+(a.copyrightFilter.length?'검색 해제':'검색')+'</button></div><div class="auto-filter-summary">'+esc(filterSummary())+'</div></section><details class="auto-card auto-run-options" open><summary>자동생성 옵션 · '+a.interval+'초 ± '+a.jitter+'초 · '+(a.infinite?'무한':a.count+'장')+'</summary><div class="auto-option-grid"><label>기본 간격(초)<input id="autoInterval" type="number" min="0.5" max="60" step="0.1" value="'+a.interval+'"></label><label>흔들림 ±(초)<input id="autoJitter" type="number" min="0" max="30" step="0.1" value="'+a.jitter+'"></label><label>총 목표(장)<input id="autoCount" type="number" inputmode="numeric" min="'+(run.paused?run.completed+1:1)+'" max="9999" value="'+a.count+'"'+(a.infinite||run.active&&!run.paused?' disabled':'')+'></label><label class="auto-check"><input id="autoInfinite" type="checkbox"'+(run.active&&!run.paused?' disabled':'')+(a.infinite?' checked':'')+'>무한 반복</label></div><div class="auto-cost-line">'+(run.active?'남은 예상 비용 ':'예상 비용 ')+(a.infinite?'—':(estimateAnlas()*(run.active?Math.max(0,run.target-run.completed):a.count)).toLocaleString())+' Anlas</div></details><section id="autoProgress" class="auto-card auto-progress'+(run.active?'':' hidden')+'">'+progressText()+'</section><button id="openAutoPreview" class="action auto-preview-open">랜덤 미리보기</button></div></div>'}
function refresh(){if(state.activePanel===4)openPanel(4);else if(state.activePanel===2)openPanel(2)}
function saveOptions(){
 var a=state.autoSettings, before={interval:a.interval,jitter:a.jitter,count:a.count,infinite:a.infinite};
 var infinite=q('#autoInfinite',panelContent).checked, total=Number(q('#autoCount',panelContent).value);
 if(run.active&&!run.paused){infinite=a.infinite;total=a.count;}
 if(infinite)total=a.count;
 if(run.paused && a.infinite && !infinite && total<=run.completed)total=run.completed+1;
 var min=run.paused?run.completed+1:1;
 if(!infinite && (!Number.isInteger(total)||total<min||total>9999)){
   toast('전체 목표는 '+min+'~9999장으로 입력해 주세요.');
   if(run.paused){q('#autoPause').disabled=true;return;}
   refresh();return;
 }
 a.interval=Math.max(.5,Number(q('#autoInterval',panelContent).value)||2);
 a.jitter=Math.max(0,Math.min(a.interval-.1,Number(q('#autoJitter',panelContent).value)||0));
 a.count=total;a.infinite=infinite;
 if(!persist()){
   Object.assign(a,before);toast('자동생성 설정 저장 실패');
   if(run.paused){q('#autoPause').disabled=true;return;}
   refresh();return;
 }
 if(run.paused)q('#autoPause').disabled=false;
 if(run.paused && (before.count!==total || before.infinite!==infinite)){
   applyPausedTarget(total,infinite);
   toast(infinite?'무한 반복으로 변경했어요.':'총 '+total+'장 · '+(total-run.completed)+'장 남음');
 }
 refresh();
}
function bindPanel4(){
 if(run.paused){
   const totalInput=q('#autoCount',panelContent);
   q('#autoPause').disabled=false;
   totalInput.oninput=()=>{
     const n=Number(totalInput.value);
     q('#autoPause').disabled=!Number.isInteger(n)||n<=run.completed||n>9999;
   };
 }
 Array.prototype.forEach.call(panelContent.querySelectorAll('[data-manage-category]'),function(x){x.onclick=function(){openData(x.dataset.manageCategory)}});q('#openAutoDataEditor',panelContent).onclick=function(){openData()};q('#openCopyrightList',panelContent).onclick=openCopyright;q('#openAutoPreview',panelContent).onclick=openPreview;q('#applyCopyrightSearch',panelContent).onclick=function(){if(state.autoSettings.copyrightFilter.length){setCopyright([]);refresh();return}var r=applySearch(q('#copyrightSearch',panelContent).value);if(!r.ok)toast(r.message);else refresh()};['autoInterval','autoJitter','autoCount'].forEach(function(n){q('#'+n,panelContent).onchange=saveOptions});q('#autoInfinite',panelContent).onchange=saveOptions}
function requestObject(){
 var characters = window.NAICharacters ? NAICharacters.requestCharacters() : state.characters.map(function(c){return{positive:c.positive||'',negative:c.negative||'',x:c.x,y:c.y}});
 return NAISeed.applyToRequest({prompt:state.mainPositive,negativePrompt:state.mainNegative,characters:characters,positionMode:state.positionMode,model:modelWireId(state.model),sampler:state.sampler,width:state.width,height:state.height,steps:state.steps,scale:state.scale})}
function notificationStatus(){return run.stop?'중단 대기 중':run.paused?'일시중지':run.pausing?'현재 장 완료 후 일시중지':run.waiting?'다음 생성 대기':'이미지 생성 중'}
function startForegroundRun(){try{if(AndroidNovelAI.startAutoGenerationForeground)AndroidNovelAI.startAutoGenerationForeground(run.completed,run.target,state.autoSettings.infinite,notificationStatus())}catch(_){} }
function updateForegroundRun(){if(!run.active||run.stop||run.paused)return;try{if(AndroidNovelAI.updateAutoGenerationForeground)AndroidNovelAI.updateAutoGenerationForeground(run.completed,run.target,state.autoSettings.infinite,notificationStatus())}catch(_){} }
function stopForegroundRun(){try{if(window.AndroidNovelAI&&AndroidNovelAI.stopAutoGenerationForeground)AndroidNovelAI.stopAutoGenerationForeground()}catch(_){} }
function completeForegroundRun(){try{if(window.AndroidNovelAI&&AndroidNovelAI.completeAutoGenerationForeground)AndroidNovelAI.completeAutoGenerationForeground(run.completed,run.target,'자동생성 완료')}catch(_){} }
function cancelScheduledNext(){clearTimeout(run.timer);run.timer=null;try{if(window.AndroidNovelAI&&AndroidNovelAI.cancelAutoGenerationNext)AndroidNovelAI.cancelAutoGenerationNext()}catch(_){} }
function randomConfigError(){if(window.NAIDuo && NAIDuo.active())return NAIDuo.validate(true);if(window.NAICharacters)NAICharacters.normalizeState();for(var i=0;i<state.characters.length;i++){var character=state.characters[i];if(character.randomEnabled!==true)continue;var categories=effectiveCategories(character);if(!categories.length)return'C'+(i+1)+'의 랜덤 분류를 하나 이상 선택해 주세요.';for(var n=0;n<categories.length;n++){var category=categories[n],pool=category==='characters'?characterPool():activePool(category);if(!pool.length){var found=categoryByKey(category);return'C'+(i+1)+'의 '+(found?found.label:category)+' 분류에 사용할 데이터가 없습니다.'}}}return''}
function startRun(){ensure();if(run.active||state.generating)return;if(window.NAICharacters)NAICharacters.normalizeState();if(!window.AndroidNovelAI||!AndroidNovelAI.generateImage){toast('Android APK에서 생성할 수 있습니다.');return}if(AndroidNovelAI.hasToken&&AndroidNovelAI.hasToken()!==true){openSettings();toast('먼저 API 키를 연결해 주세요.');return}var configError=randomConfigError();if(configError){toast(configError);return}var acc=accountValues();if(acc.total!=null&&acc.total<estimateAnlas()){toast('Anlas가 부족합니다.');return}if(AndroidNovelAI.isBackgroundExecutionAllowed&&AndroidNovelAI.isBackgroundExecutionAllowed()!==true){try{if(AndroidNovelAI.requestBackgroundExecution)AndroidNovelAI.requestBackgroundExecution()}catch(_){}toast('배터리 제한을 해제한 뒤 자동생성을 다시 눌러 주세요.');return}if(AndroidNovelAI.prepareAutoGenerationNotification&&AndroidNovelAI.prepareAutoGenerationNotification()!==true){toast('알림 권한을 허용하면 자동생성을 시작합니다.');return}run.active=true;run.stop=false;run.waiting=false;run.paused=false;run.pausing=false;run.completed=0;run.errors=0;run.target=state.autoSettings.count;
 run.mix=window.NAIDuo && NAIDuo.active() ? NAIDuo.autoPlan(run.target) : null;
 run.changeMix=false;
 run.retryScene=null;
 state.generating=true;startForegroundRun();updateButtons();refresh();nextGeneration()}
// A submitted request always finishes with its original pair. Changes start at
// the next dispatch, using the actual remaining count (including failed slots).
function mixStatus(){
 if(!run.active || run.stop)return null;
 var next=run.completed+(run.waiting?0:1);
 var batch=run.changeMix?null:run.mix;
 var current=batch && NAIDuoMix.blockAt(batch,next);
 return {completed:run.completed, target:run.target, waiting:run.waiting,
   paused:run.paused, pausing:run.pausing, first:current?batch.blocks.indexOf(current):0,
   pending:batch && !state.autoSettings.infinite ? batch.blocks.map(b=>Math.max(0,Math.min(b.count,b.end-next))) : null,
   remaining:state.autoSettings.infinite?run.target:Math.max(0,run.target-next), infinite:state.autoSettings.infinite};
}
// Keep the saved weights intact. Resizing only affects the remaining batch.
function applyPausedTarget(total,infinite){
 if(!run.paused)return;
 var first=mixStatus().first;
 run.target=total;
 if(run.mix && !run.changeMix){
   run.mix=NAIDuo.autoPlan(infinite?total:total-run.completed,run.completed,infinite?0:first);
 }
 updateButtons();
}
function updateMix(changed){
 if(!run.active||run.stop)return;
 if(changed)run.changeMix=true;
 var auto=state.autoSettings;
 if(run.paused && (auto.count!==run.target || changed))applyPausedTarget(auto.count,auto.infinite);
 if(state.activePanel===4)openPanel(4);
}
function enterPause(){
 flushBalance();
 run.waiting=true;run.pausing=false;run.paused=true;
 cancelScheduledNext();clearInterval(run.tick);
 stopForegroundRun();updateButtons();refresh();
 toast('일시중지 · '+run.completed+'장 완료');
}
function pauseRun(){
 if(!run.active||run.stop||run.paused||run.pausing)return;
 if(run.waiting){enterPause();return;}
 run.pausing=true;updateButtons();refresh();
 toast('현재 요청이 끝나면 일시중지해요.');
}
function resumeRun(){
 if(!run.active||!run.paused||run.stop)return;
 var error=randomConfigError();
 if(error){toast(error);return;}
 if(AndroidNovelAI.hasToken&&AndroidNovelAI.hasToken()!==true){toast('API 키를 확인해 주세요.');return;}
 var acc=accountValues();
 if(acc.total!=null&&acc.total<estimateAnlas()){toast('Anlas가 부족합니다.');return;}
 run.paused=false;run.waiting=false;
 startForegroundRun();refresh();nextGeneration();
}
function notifyMix(){
 if(window.NAIDuo && NAIDuo.updateMixView)NAIDuo.updateMixView();
}
function nextGeneration(){
 if(run.paused||run.pausing)return;
 if(!run.active||run.stop||(!state.autoSettings.infinite&&run.completed>=run.target)){
   finishRun(run.stop?'사용자 중단':'완료');return;
 }
 run.waiting=false;
 updateButtons();
 try {
   var request;
   if(window.NAIDuo && NAIDuo.active()){
     if(run.changeMix){
       run.mix=NAIDuo.autoPlan(state.autoSettings.infinite ? run.target : run.target-run.completed,run.completed);
       run.changeMix=false;
     }
     var block=run.mix && NAIDuoMix.blockAt(run.mix,run.completed);
     if(NAIDuo.mixEnabled()&&!block){finishRun('조합별 비율 확인');return;}
     var combo=NAIDuo.draw(block ? block.names : null,run.retryScene,!!block?.random);
     if(combo.error){finishRun('중단');toast(combo.error);return;}
     request=combo.request;
     run.retryScene=request.duo.id;
     run.lastSelections=null;
   } else {
     run.lastSelections=generateRandom(null,run.completed).characters;
     request=requestObject();
   }
   state.pendingGenerationRequest=JSON.parse(JSON.stringify(request));
   AndroidNovelAI.generateImage(JSON.stringify(request));
 } catch(e){handleAutoError({message:e.message||'요청 실패'});}
}
function scheduleNext(){
 if(run.stop){finishRun('사용자 중단');return;}
 if(run.pausing){enterPause();return;}
 var a=state.autoSettings,delay=Math.max(.1,a.interval+(Math.random()*2-1)*a.jitter),delayMs=Math.round(delay*1000),nativeScheduled=false;run.waiting=true;var end=Date.now()+delayMs;clearTimeout(run.timer);run.timer=null;clearInterval(run.tick);run.tick=setInterval(function(){if(!run.active){clearInterval(run.tick);return}var el=q('#autoProgress',panelContent);if(el)el.innerHTML=progressText()+'<small> · '+Math.max(0,(end-Date.now())/1000).toFixed(1)+'초</small>'},200);try{if(window.AndroidNovelAI&&AndroidNovelAI.scheduleAutoGenerationNext)nativeScheduled=AndroidNovelAI.scheduleAutoGenerationNext(delayMs)===true}catch(_){}if(!nativeScheduled)run.timer=setTimeout(nextFromNativeTimer,delayMs);updateButtons()}
function nextFromNativeTimer(){if(!run.active||!run.waiting||run.paused||run.pausing||run.stop)return;clearTimeout(run.timer);run.timer=null;clearInterval(run.tick);nextGeneration()}
function stopRun(reason){if(!run.active)return;run.stop=true;cancelScheduledNext();clearInterval(run.tick);stopForegroundRun();if(run.waiting)finishRun(reason||'중단');else{updateButtons();refresh()}}
function finishRun(reason){flushBalance();cancelScheduledNext();clearInterval(run.tick);run.active=false;run.waiting=false;run.paused=false;run.pausing=false;run.mix=null;run.retryScene=null;state.generating=false;if(reason==='완료')completeForegroundRun();else stopForegroundRun();persist();updateButtons();refresh();toast('자동생성 '+reason+' · '+run.completed+'장 완료')}
function updateButtons(){
 notifyMix();
 var gen=q('#gen'),auto=q('#auto'),pause=q('#autoPause'),edit=q('#autoEditCount');
 gen.disabled=run.active;
 gen.classList.toggle('hidden',run.active);
 pause.classList.toggle('hidden',!run.active);
 pause.disabled=run.stop||run.pausing;
 pause.textContent=run.paused?'재개':run.pausing?'완료 대기':'일시중지';
 pause.setAttribute('data-resume',String(run.paused));
 q('.duo-switch').classList.toggle('hidden',run.paused);
 edit.classList.toggle('hidden',!run.paused);
 edit.textContent='장수 변경\n'+run.completed+' / '+(state.autoSettings.infinite?'∞':run.target);
 auto.disabled=run.active&&run.stop;
 auto.textContent=run.active?(run.stop?'중단 대기':'자동생성 중단'):'자동생성';
 var b=q('#startAutoRun',panelContent);
 if(b)b.textContent=run.active?'자동생성 중단':'자동생성 시작';
 updateForegroundRun();
}
function handleAutoSuccess(payload){try{var r=JSON.parse(payload);if(!r.cacheId||!r.thumbnailDataUrl)throw new Error('임시 이미지 데이터가 없습니다.');run.completed++;run.errors=0;run.retryScene=null;addGeneratedImage(r,generationResultMeta({fileName:r.fileName,seed:r.seed,model:r.model,auto:true,iteration:run.completed,selections:run.lastSelections,generatedAt:new Date().toISOString()}));if(run.stop||(!state.autoSettings.infinite&&run.completed>=run.target))finishRun(run.stop?'사용자 중단':'완료');else scheduleNext()}catch(e){handleAutoError({message:e.message})}}
function handleAutoError(payload){state.pendingGenerationRequest=null;var e={};try{e=typeof payload==='string'?JSON.parse(payload):payload||{}}catch(_){e={message:payload}}var msg=String(e.message||'알 수 없는 오류'),fatal=e.status===401||e.status===403||e.status===402||/auth|token|anlas|subscription|quota/i.test(msg);run.errors++;if(fatal||run.errors>=3){finishRun(fatal?'인증 또는 잔여량 오류':'연속 오류 3회');toast(msg)}else scheduleNext()}
function openCopyright(){q('#copyrightGroupList').innerHTML=works().map(function(w){return'<label class="copyright-group-row"><input type="checkbox" data-copyright-key="'+esc(w.key)+'"'+(state.autoSettings.copyrightFilter.indexOf(w.key)>=0?' checked':'')+'><span>'+esc(w.label)+'</span><b>'+w.count+'</b></label>'}).join('');q('#copyrightModal').classList.remove('hidden')}
function setCharacterRandomCategories(index,categories,sequentialCategories,cosplay){if(window.NAICharacters)NAICharacters.normalizeState();var character=state.characters[Number(index)];if(!character)return false;var selected=(categories||[]).filter(function(value,i,values){return!!categoryByKey(value)&&values.indexOf(value)===i}),sequential=Array.isArray(sequentialCategories)?sequentialCategories:(character.randomSequentialCategories||[]);character.randomCategories=selected;
  character.randomCosplay=selected.includes('characters') && (cosplay===undefined?character.randomCosplay:cosplay===true);
  character.randomSequentialCategories=sequential.filter(function(value,i,values){return selected.indexOf(value)>=0&&values.indexOf(value)===i});if(!persist())toast('랜덤 분류 설정을 저장하지 못했습니다. 저장 공간을 확인해 주세요.');return true}
function bindCosplay(list, checked) {
  var toggle = q('#characterCosplay');
  var source = list.querySelector('[data-character-random-category="characters"]');
  var outfit = list.querySelector('[data-character-random-category="outfits"]');
  var sequence = list.querySelector('[data-character-sequential-category="outfits"]');
  toggle.checked = checked === true;
  if (!source || !outfit || !sequence || !outfit.closest) return;
  var row = outfit.closest('.character-random-category-option');
  if (!row) return;
  var count = row.querySelector('small'), originalCount = count.textContent;
  function sync() {
    var on = toggle.checked;
    if (on && !source.checked) {
      source.checked = true;
      source.dispatchEvent(new Event('change', {bubbles:true}));
    }
    outfit.disabled = on;
    sequence.disabled = on || !outfit.checked;
    row.classList.toggle('cosplay-paused', on);
    count.textContent = on ? '잠시 제외' : originalCount;
  }
  toggle.onchange = sync;
  source.onchange = function () { if (!source.checked) { toggle.checked = false; sync(); } };
  sync();
}
function openCharacterRandomSettings(index,choices){ensure();if(window.NAICharacters)NAICharacters.normalizeState();index=Math.max(0,Math.min(Number(index)||0,state.characters.length-1));if(!state.characters[index]){toast('설정할 캐릭터가 없습니다.');return}randomConfigIndex=index;var selected=choices?choices.selected:selectedRandomCategories(state.characters[index]),sequential=choices?choices.sequential:selectedSequentialCategories(state.characters[index]),list=q('#characterRandomCategoryList');q('#characterRandomTitle').textContent='C'+(index+1)+' 랜덤 분류 설정';list.innerHTML=CATS.map(function(c){var n=c.key==='characters'?characterPool().length:activePool(c.key).length,isSelected=selected.indexOf(c.key)>=0;return'<div class="character-random-category-option"><label class="character-random-category-main"><input type="checkbox" data-character-random-category="'+c.key+'"'+(isSelected?' checked':'')+'><span>'+c.label+'</span><small>'+n+'개</small></label><label class="character-random-sequential"><input type="checkbox" data-character-sequential-category="'+c.key+'"'+(sequential.indexOf(c.key)>=0?' checked':'')+(isSelected?'':' disabled')+'><span>순차</span></label><button class="character-random-details" data-character-random-details="'+c.key+'" aria-label="'+c.label+' 상세 목록">목록</button></div>'}).join('');Array.prototype.forEach.call(list.querySelectorAll('[data-character-random-details]'),function(button){button.onclick=function(){openCharacterCategoryData(button.dataset.characterRandomDetails)}});list.onchange=function(event){var target=event.target||{},category=target.dataset&&target.dataset.characterRandomCategory;if(!category)return;var sequentialInput=list.querySelector('[data-character-sequential-category="'+category+'"]');if(!sequentialInput)return;sequentialInput.disabled=target.checked!==true;if(target.checked!==true)sequentialInput.checked=false};bindCosplay(list,choices?choices.cosplay:state.characters[index].randomCosplay);q('#characterRandomModal').classList.remove('hidden')}
function closeCharacterRandomSettings(){q('#characterRandomModal').classList.add('hidden');randomConfigIndex=-1;randomConfigDraft=null;returnToRandomSettings=false}
function readCharacterRandomChoices(){var selected=[],sequential=[];Array.prototype.forEach.call(q('#characterRandomCategoryList').querySelectorAll('[data-character-random-category]'),function(input){if(input.checked)selected.push(input.dataset.characterRandomCategory)});Array.prototype.forEach.call(q('#characterRandomCategoryList').querySelectorAll('[data-character-sequential-category]'),function(input){if(input.checked&&selected.includes(input.dataset.characterSequentialCategory))sequential.push(input.dataset.characterSequentialCategory)});return{selected:selected,sequential:sequential,cosplay:q('#characterCosplay').checked}}
function openCharacterCategoryData(category){if(randomConfigIndex<0||!categoryByKey(category))return false;randomConfigDraft=readCharacterRandomChoices();returnToRandomSettings=true;q('#characterRandomModal').classList.add('hidden');openData(category);return true}
function applyCharacterRandomSettings(){if(randomConfigIndex<0)return closeCharacterRandomSettings();var choices=readCharacterRandomChoices(),index=randomConfigIndex;setCharacterRandomCategories(index,choices.selected,choices.sequential,choices.cosplay);closeCharacterRandomSettings();if(state.activePanel===2)openPanel(2)}
function selectedCategory(){return q('#autoDataCategory').value||'characters'}
function selectedGroup(category){category=category||selectedCategory();var gs=groups(category),sid=selectedGroups[category]||'builtin',g=gs.find(function(x){return x.id===sid})||gs[0]||{id:'',name:'그룹 없음',enabled:false,entries:[]};selectedGroups[category]=g.id;return g}
function bindLongPress(el,onTap,onLong,onDoubleTap){var fired=false,tapTimer=null;el.onpointerdown=function(e){fired=false;clearTimeout(pressTimer);pressTimer=setTimeout(function(){fired=true;clearTimeout(tapTimer);tapTimer=null;onLong(e)},550)};el.onpointerup=function(){clearTimeout(pressTimer)};el.onpointercancel=function(){clearTimeout(pressTimer)};el.onclick=function(e){if(fired){fired=false;return}if(!onDoubleTap){onTap(e);return}if(tapTimer){clearTimeout(tapTimer);tapTimer=null;onDoubleTap(e);return}tapTimer=setTimeout(function(){tapTimer=null;onTap(e)},280)};el.oncontextmenu=function(e){e.preventDefault();fired=true;clearTimeout(pressTimer);clearTimeout(tapTimer);tapTimer=null;onLong(e)}}
function renameGroup(category,g){var n=prompt('그룹 이름 변경',g.name);if(n&&renameLibraryGroup(category,g.id,n)){renderGroups();renderFullList();refresh()}}
function openGroupActions(c,g){if(!g||!g.id)return;actionGroup={category:c,id:g.id};q('#autoGroupActionName').textContent=g.name;q('#autoGroupActionModal').classList.remove('hidden')}
function closeGroupActions(){q('#autoGroupActionModal').classList.add('hidden');actionGroup=null}
function actionGroupValue(){if(!actionGroup)return null;return groups(actionGroup.category).find(function(g){return g.id===actionGroup.id})||null}
function deleteActionGroup(){var g=actionGroupValue();if(!g)return closeGroupActions();if(!confirm(g.name+' 그룹과 안의 모든 항목을 삭제할까요?'))return;deleteLibraryGroup(actionGroup.category,g.id);closeGroupActions();renderGroups();if(!q('#autoFullListModal').classList.contains('hidden'))renderFullList();refresh();toast('그룹을 삭제했습니다.')}
function setGroupEnabled(c,groupId,enabled){ensure();if(groupId==='builtin'){state.autoSettings.builtinEnabled[c]=enabled===true}else if(catalogs[c]&&groupId===catalogs[c].id){state.autoSettings.builtinEnabled[groupId]=enabled===true}else if(groupId==='builtin2'&&BUILTIN2[c]){state.autoSettings.builtin2Enabled[c]=enabled===true}else{var target=state.autoLibrary.groups[c].find(function(x){return x.id===groupId});if(!target)return false;target.enabled=enabled===true}clearPools();persist();return true}
function toggleGroup(c,g){var current=groups(c).find(function(x){return x.id===g.id});if(!current||!setGroupEnabled(c,g.id,!current.enabled))return;renderGroups();refresh()}
function renderGroups(){var c=selectedCategory(),list=q('#autoGroupList');list.innerHTML=groups(c).map(function(g){return '<div class="ux-group-row '+(g.enabled?'enabled':'disabled')+'"><input type="checkbox" data-group-enable="'+esc(g.id)+'" aria-label="'+esc(g.name)+' 랜덤 사용"'+(g.enabled?' checked':'')+'><button class="auto-group-row" data-group="'+esc(g.id)+'"><span>'+esc(g.name)+'</span><small>'+g.entries.length+'개'+(g.builtin?' · 기본':'')+'</small></button><button class="ux-group-manage" data-group-manage="'+esc(g.id)+'">관리</button></div>';}).join('');Array.prototype.forEach.call(list.querySelectorAll('[data-group]'),function(b){b.onclick=function(){openFullList(b.dataset.group)}});Array.prototype.forEach.call(list.querySelectorAll('[data-group-enable]'),function(input){input.onchange=function(){setGroupEnabled(c,input.dataset.groupEnable,input.checked);renderGroups();refresh()}});Array.prototype.forEach.call(list.querySelectorAll('[data-group-manage]'),function(b){b.onclick=function(){var g=groups(c).find(function(x){return x.id===b.dataset.groupManage});openGroupActions(c,g)}});q('#autoDataCount').textContent=activePool(c).length+'개 활성'}
function bindEntryGesture(el,e,g,c){
 var sx=0,sy=0,moved=false,longFired=false,pointerActive=false,suppressClick=false;
 function movement(ev){var dx=ev.clientX-sx,dy=ev.clientY-sy;if(Math.abs(dx)>12||Math.abs(dy)>12){moved=true;clearTimeout(pressTimer)}return{dx:dx,dy:dy}}
 el.onpointerdown=function(ev){sx=ev.clientX;sy=ev.clientY;moved=false;longFired=false;pointerActive=true;suppressClick=false;clearTimeout(pressTimer);pressTimer=setTimeout(function(){if(pointerActive&&!moved){longFired=true;openEdit(e,g)}},550)};
 el.onpointermove=function(ev){if(!pointerActive)return;var d=movement(ev);if(d.dx<0&&Math.abs(d.dx)>Math.abs(d.dy))el.style.transform='translateX('+Math.max(-80,d.dx)+'px)'};
 el.onpointerup=function(ev){if(!pointerActive)return;var d=movement(ev);clearTimeout(pressTimer);pointerActive=false;suppressClick=moved||longFired;el.style.transform='';if(!longFired&&d.dx<=-55&&Math.abs(d.dx)>Math.abs(d.dy)){if(!g.builtin||confirm(e.prompt+' 태그를 기본 목록에서 삭제할까요?')){removeEntry(c,e.id);renderFullList();renderGroups();refresh()}}};
 el.onpointercancel=function(){clearTimeout(pressTimer);pointerActive=false;moved=true;suppressClick=true;el.style.transform=''};
 el.onclick=function(ev){if(ev.detail===0&&!pointerActive){clearTimeout(pressTimer);openEdit(e,g)}else if(!suppressClick&&!moved&&!longFired)openEdit(e,g)};
 el.oncontextmenu=function(ev){ev.preventDefault();if(!longFired){longFired=true;suppressClick=true;openEdit(e,g)}};
}
function renderFullList(){
 var c=selectedCategory(),gs=groups(c),g=selectedGroup(c),groupList=q('#autoFullGroupList');
 groupList.innerHTML=gs.map(function(x){return '<div class="ux-full-group-row"><button class="auto-full-group-row'+(x.id===g.id?' selected':'')+'" data-full-group="'+esc(x.id)+'"><span>'+esc(x.name)+'</span><small>'+(x.enabled?'사용 중 · ':'제외 · ')+x.entries.length+'개</small></button><button data-full-manage="'+esc(x.id)+'">관리</button></div>';}).join('');
 Array.prototype.forEach.call(groupList.querySelectorAll('[data-full-group]'),function(b){b.onclick=function(){selectedGroups[c]=b.dataset.fullGroup;editingId='';fullPage=0;renderFullList()}});
 Array.prototype.forEach.call(groupList.querySelectorAll('[data-full-manage]'),function(b){b.onclick=function(){openGroupActions(c,gs.find(function(x){return x.id===b.dataset.fullManage}))}});
 var matchingNames = Object.create(null);
 var catalog = c==='actions' ? NAIPoseCatalog : catalogs[c] && catalogs[c].source;
 if(catalog && entrySearch) {
   catalog.search(entrySearch).forEach(function (item) { matchingNames[item.name]=true; });
 }
 var query = key(entrySearch);
 var tagQuery = catalog ? key(query.replace(/_/g,' ')) : '';
 var entries=(searchAllGroups?gs:[g]).reduce(function(all,group){return all.concat(group.entries.map(function(e){return {entry:e,group:group}}))},[]).filter(function(row){return !query||matchingNames[row.entry.label]||
   (tagQuery && row.entry.label && key(row.entry.prompt).includes(tagQuery))||
   key((row.entry.label||'')+' '+row.entry.prompt+' '+(row.entry.copyright||'')+' '+row.group.name).indexOf(query)>=0});
 q('#autoFullListSummary').textContent=CATS.find(function(x){return x.key===c}).label+' · '+(searchAllGroups?'모든 그룹':g.name)+' · '+entries.length+'개';q('#autoDataWorkField').classList.toggle('hidden',c!=='characters');q('#autoDataCopyright').classList.toggle('hidden',c!=='characters');q('#saveAutoData').disabled=!g.id;q('#deleteAutoGroup').disabled=!g.id;
 var pageSize=entryPageSize(),pages=Math.max(1,Math.ceil(entries.length/pageSize));fullPage=Math.max(0,Math.min(fullPage,pages-1));q('#autoDataPageLabel').textContent=(fullPage+1)+' / '+pages;var pageStart=Math.max(0,Math.min(fullPage-2,pages-5)),pageButtons='';for(var pi=pageStart;pi<Math.min(pages,pageStart+5);pi++)pageButtons+='<button data-data-page="'+pi+'" aria-label="'+(pi+1)+' 페이지"'+(pi===fullPage?' aria-current="page"':'')+'>'+(pi+1)+'</button>';q('#autoDataPages').innerHTML=pageButtons;Array.prototype.forEach.call(q('#autoDataPages').querySelectorAll('[data-data-page]'),function(b){b.onclick=function(){fullPage=Number(b.dataset.dataPage);renderFullList()}});q('#autoDataPrev').disabled=!fullPage;q('#autoDataNext').disabled=fullPage>=pages-1;
 var visible=entries.slice(fullPage*pageSize,(fullPage+1)*pageSize);
 q('#autoDataList').innerHTML=visible.map(function(row){var e=row.entry;return '<div class="auto-data-option has-character-star'+(e.enabled===false?' excluded':'')+'"><input type="checkbox" data-entry-enable="'+esc(e.id)+'" aria-label="'+esc(e.prompt)+' 사용"'+(e.enabled===false?'':' checked')+'><button class="auto-data-row" data-entry="'+esc(e.id)+'"><span>'+esc(e.label||e.prompt)+'</span><small>'+esc((e.label?e.prompt:e.copyright||'')+(searchAllGroups?' · '+row.group.name:''))+'</small></button>'+(window.NAITagFavorites?NAITagFavorites.starHtml(e,c):'')+'</div>'}).join('')||'<p class="auto-empty-list">검색 결과가 없습니다.</p>';
 function find(id){return visible.find(function(row){return row.entry.id===id})}
 Array.prototype.forEach.call(q('#autoDataList').querySelectorAll('[data-entry]'),function(b){var row=find(b.dataset.entry);bindEntryGesture(b,row.entry,row.group,c)});
 Array.prototype.forEach.call(q('#autoDataList').querySelectorAll('[data-entry-enable]'),function(input){input.onchange=function(){var row=find(input.dataset.entryEnable);setEntryEnabled(c,row.group.id,row.entry.id,input.checked);renderFullList();renderGroups();refresh()}});
 Array.prototype.forEach.call(q('#autoDataList').querySelectorAll('[data-character-favorite]'),function(b){b.onclick=function(event){event.preventDefault();event.stopPropagation();var row=find(b.dataset.characterFavorite);if(row&&NAITagFavorites.toggle(row.entry,c))renderFullList()}});
}
function openData(category){editingId='';if(categoryByKey(category))q('#autoDataCategory').value=category;renderGroups();var hint=q('#autoDataModal small');if(hint)hint.textContent='그룹 이름을 눌러 목록 · 체크박스로 사용/제외 · 관리로 이름/삭제';q('#autoDataModal').classList.remove('hidden')}
function closeData(){q('#autoDataModal').classList.add('hidden');refresh();if(returnToRandomSettings&&randomConfigIndex>=0){returnToRandomSettings=false;openCharacterRandomSettings(randomConfigIndex,randomConfigDraft);randomConfigDraft=null}}
// Two-column rows that fit the visible list area, so the list itself never scrolls.
// The card grows with its content, so measure against the room the modal allows, not the card's current size.
function entryPageSize(){var area=q('.auto-full-list-scroll'),list=q('#autoDataList'),card=q('.auto-full-list-card'),modal=q('#autoFullListModal');if(!area||!list||!card||!modal||!area.clientHeight||typeof getComputedStyle!=='function')return ENTRY_PAGE_SIZE;var ms=getComputedStyle(modal),room=modal.clientHeight-(parseFloat(ms.paddingTop)||0)-(parseFloat(ms.paddingBottom)||0),extra=Math.max(0,room-card.getBoundingClientRect().height),row=list.querySelector('.auto-data-option'),rowHeight=(row?row.getBoundingClientRect().height:42)+8,top=list.getBoundingClientRect().top-area.getBoundingClientRect().top+area.scrollTop,space=area.clientHeight+extra-top;if(!(space>0)||!(rowHeight>20))return ENTRY_PAGE_SIZE;return Math.max(4,Math.min(12,Math.floor((space+8)/rowHeight)*2))}
function setEntrySearch(value){
 entrySearch=value;
 q('#autoEntrySearch').value=value;
 fullPage=0;
}
function openFullList(groupId){
 var c=selectedCategory();
 q('#autoDataCopyright').value=c==='characters' ? state.autoSettings.characterAddWork||'' : '';
 setEntrySearch(c==='characters' && state.autoSettings.searchByPickedWork ? q('#autoDataCopyright').value : '');
 searchAllGroups=false;
 q('#autoEntrySearchAll').checked=false;
 if(typeof groupId==='string'&&groups(c).some(function(g){return g.id===groupId})){selectedGroups[c]=groupId;editingId=''}q('#autoFullListModal').classList.remove('hidden');renderFullList()}
function openEdit(e,g){editingId=e.id;q('#autoEditTitle').textContent=e.label?e.label+' · 태그 수정':'태그 수정';q('#autoEditPrompt').value=e.prompt;q('#autoEditPrompt').disabled=false;q('#autoEditCopyright').value=e.copyright||'';q('#autoEditCopyright').disabled=false;q('#autoEditWorkField').classList.toggle('hidden',selectedCategory()!=='characters');q('#autoEditCopyright').classList.toggle('hidden',selectedCategory()!=='characters');q('#confirmAutoEdit').classList.remove('hidden');q('#autoEditModal').classList.remove('hidden')}
function addGroup(category,name,deferSave){var g={id:id(),name:String(name||'새 그룹').trim().slice(0,50)||'새 그룹',enabled:true,entries:[]};state.autoLibrary.groups[category].push(g);selectedGroups[category]=g.id;delete cachedPools[category];if(deferSave!==true)persist();return g}
function characterIdentity(prompt){var canonical=key(prompt).normalize('NFC').replace(/\\([()])/g,'$1').replace(/\s+/g,'_').replace(/_*\(/g,'_('),alias=CHARACTER_ALIASES[canonical]||canonical;return key(alias).normalize('NFC').replace(/\s+/g,'_').replace(/_*\(/g,'_(')}
function characterCatalog(){return (BUILTIN.characters||[]).concat(BUILTIN2.characters||[]).concat(groups('characters').reduce(function(all,g){return all.concat(g.entries)},[])).map(function(e){return{prompt:e.prompt,copyright:e.copyright||''}})}
function appendCharacterTags(groupId,incoming){
 var g=groups('characters').find(function(x){return x.id===groupId});if(!g)return{added:0,duplicates:0,excluded:0,saved:false};
 var seen=Object.create(null),fresh=[],duplicates=0,excluded=0;
 g.entries.forEach(function(e){seen[characterIdentity(e.prompt)]=true});
 (Array.isArray(incoming)?incoming:[]).forEach(function(e){
  var prompt=String(e&&e.prompt||'').trim(),work=String(e&&e.copyright||'').trim();
  if(!prompt||prompt.length>500||work.length>120||NAICharacterExclusions.isExcluded(prompt)){excluded++;return}
  var identity=characterIdentity(prompt);if(seen[identity]){duplicates++;return}seen[identity]=true;
  fresh.push({id:id(),prompt:prompt,copyright:work});
 });
 if(g.builtin){var byCategory=state.autoSettings.builtinGroupAdded.characters||(state.autoSettings.builtinGroupAdded.characters={});byCategory[g.id]=(byCategory[g.id]||[]).concat(fresh)}
 else g.entries=g.entries.concat(fresh);
 return{added:fresh.length,duplicates:duplicates,excluded:excluded,saved:persistLibrary()};
}
function randomPromptIdentity(prompt){return key(prompt).replace(/_/g,' ').split(',').map(function(t){return t.trim().replace(/\s+/g,' ')}).filter(Boolean).sort().join(', ')}
function appendRandomPrompt(category,groupId,prompt,work){
 ensure();prompt=String(prompt||'').trim();work=String(work||'').trim();
 var failed={added:0,duplicates:0,excluded:1,saved:false};
 if(!categoryByKey(category)||!prompt||prompt.length>500||work.length>120)return failed;
 if(category==='characters')return appendCharacterTags(groupId,[{prompt:prompt,copyright:work}]);
 var g=groups(category).find(function(x){return x.id===groupId});if(!g)return failed;
 var identity=randomPromptIdentity(prompt);
 if(g.entries.some(function(e){return randomPromptIdentity(e.prompt)===identity}))return{added:0,duplicates:1,excluded:0,saved:false};
 var entry={id:id(),prompt:prompt};
 if(g.builtin){var byCategory=state.autoSettings.builtinGroupAdded[category]||(state.autoSettings.builtinGroupAdded[category]={});byCategory[g.id]=(byCategory[g.id]||[]).concat([entry])}
 else g.entries=g.entries.concat([entry]);
 return{added:1,duplicates:0,excluded:0,saved:persistLibrary()};
}
function saveEntry(category,prompt,work,entryId){
 var g=selectedGroup(category);if(!g.id)return null;prompt=String(prompt||'').trim().slice(0,500);
 if(!prompt){toast('태그를 입력해 주세요.');return null}
 var entry=g.entries.find(function(x){return x.id===entryId});
 if(g.builtin){
  if(!entry){
   if(entryId)return null;
   var result=appendRandomPrompt(category,g.id,prompt,String(work||'').trim().slice(0,120));
   if(result.duplicates){toast('같은 태그가 이미 목록에 있습니다.');return null}
   if(!result.added){toast('추가할 수 없는 태그입니다.');return null}
   if(!result.saved){toast('항목 저장에 실패했습니다. 저장 공간을 확인해 주세요.');return null}
   var updated=groups(category).find(function(x){return x.id===g.id});
   return updated&&updated.entries.find(function(x){return x.prompt===prompt})||null;
  }
  if(g.entries.some(function(other){return other.id!==entryId&&key(other.prompt)===key(prompt)})){toast('같은 태그가 이미 목록에 있습니다.');return null}
  var byCategory=state.autoSettings.builtinEdits[category]||(state.autoSettings.builtinEdits[category]={});
  var byGroup=byCategory[g.id]||(byCategory[g.id]={});
  var edit={prompt:prompt};if(category==='characters')edit.copyright=String(work||'').trim().slice(0,120);
  byGroup[entry.builtinKey||key(entry.prompt)]=edit;
  entry=Object.assign({},entry,edit);
 }else{
  if(!entry){entry={id:id(),prompt:prompt};g.entries.push(entry)}else entry.prompt=prompt;
  if(category==='characters')entry.copyright=String(work||'').trim().slice(0,120);
  g.entries=dedupe(g.entries);
 }
 if(!persistLibrary())toast('태그 수정을 저장하지 못했습니다. 저장 공간을 확인해 주세요.');
 return entry;
}
function removeEntry(category,entryId){
 var g=selectedGroup(category),entry=g.entries.find(function(e){return e.id===entryId});if(!entry)return false;
 if(g.builtin){
  var originalKey=entry.builtinKey||key(entry.prompt),removed=state.autoSettings.builtinRemoved[category]||[];
  if(removed.indexOf(originalKey)<0)removed.push(originalKey);
  state.autoSettings.builtinRemoved[category]=removed;
  var edits=(state.autoSettings.builtinEdits[category]||{})[g.id];if(edits)delete edits[originalKey];
 }else g.entries=g.entries.filter(function(e){return e.id!==entryId});
 if(!persistLibrary())toast('삭제 설정을 저장하지 못했습니다. 저장 공간을 확인해 주세요.');return true;
}
function stats(current,incoming){var have={};current.forEach(function(e){have[key(e.prompt)]=1});var duplicates=0,fresh=[];incoming.forEach(function(e){if(have[key(e.prompt)])duplicates++;else{have[key(e.prompt)]=1;fresh.push(e)}});return{duplicates:duplicates,fresh:fresh}}
async function importFile(file){var c=selectedCategory(),targets=state.autoLibrary.groups[c].filter(function(g){return g.enabled});if(targets.length!==1){toast(targets.length?'사용 중인 사용자 그룹이 여러 개입니다. 하나만 선택해 주세요.':'파일을 추가할 사용자 그룹 하나를 사용 상태로 켜 주세요.');return}var g=targets[0],incoming=parseText(c,await file.text()),s=stats(g.entries,incoming);if(!incoming.length){toast('추가할 항목을 찾지 못했습니다.');return}g.entries=dedupe(g.entries.concat(incoming));persistLibrary();renderGroups();refresh();toast('신규 '+s.fresh.length+'개 추가 · 중복 '+s.duplicates+'개 제외')}
function closeTop(){var ids=['#autoWorkPickerModal','#autoGroupActionModal','#autoEditModal','#autoFullListModal','#autoDataModal','#characterRandomModal','#autoPreviewModal','#copyrightModal'];for(var i=0;i<ids.length;i++){var e=q(ids[i]);if(e&&!e.classList.contains('hidden')){if(ids[i]==='#autoDataModal')closeData();else if(ids[i]==='#characterRandomModal')closeCharacterRandomSettings();else if(ids[i]==='#autoGroupActionModal')closeGroupActions();else{e.classList.add('hidden');if(ids[i]==='#autoFullListModal')renderGroups()}return true}}return false}
loadBuiltins();ensure();var oldRender=renderPanel,oldBind=bindPanel;renderPanel=function(n){return n===4?renderPanel4():oldRender(n)};bindPanel=function(n){if(n===4)bindPanel4();else oldBind(n)};
var normalSuccess=window.NAIApp.onGenerationSuccess,normalError=window.NAIApp.onGenerationError;window.NAIApp.onGenerationSuccess=function(p){if(run.active){if(!run.waiting)return handleAutoSuccess(p);return;}return normalSuccess.call(this,p)};window.NAIApp.onGenerationError=function(p){if(run.active){if(!run.waiting)return handleAutoError(p);return;}return normalError.call(this,p)};
q('#closeAutoPreviewModal').onclick=closePreview;q('#rerollAutoPreview').onclick=function(){generatePreviewRandom();renderPreview()};q('#addAutoCharacterFromPreview').onclick=function(){var r=addCharacter();if(r.ok){closePreview();openPanel(2);toast('새 캐릭터를 추가했습니다.')}};
q('#closeCharacterRandomModal').onclick=closeCharacterRandomSettings;q('#cancelCharacterRandom').onclick=closeCharacterRandomSettings;q('#applyCharacterRandom').onclick=applyCharacterRandomSettings;q('#characterRandomModal').addEventListener('click',function(e){if(e.target.id==='characterRandomModal')closeCharacterRandomSettings()});
q('#closeCopyrightModal').onclick=function(){q('#copyrightModal').classList.add('hidden')};q('#applyCopyrightGroups').onclick=function(){var a=[];Array.prototype.forEach.call(q('#copyrightGroupList').querySelectorAll('[data-copyright-key]'),function(x){if(x.checked)a.push(x.dataset.copyrightKey)});setCopyright(a);q('#copyrightModal').classList.add('hidden');refresh()};q('#clearCopyrightGroups').onclick=function(){setCopyright([]);q('#copyrightModal').classList.add('hidden');refresh()};
q('#closeAutoDataModal').onclick=closeData;q('#autoDataCategory').onchange=function(){editingId='';renderGroups()};q('#openAutoFullList').onclick=openFullList;q('#closeAutoFullList').onclick=function(){q('#autoFullListModal').classList.add('hidden');renderGroups()};
q('#newAutoGroup').onclick=function(){var n=prompt('새 그룹 이름','사용자 그룹');if(n){addGroup(selectedCategory(),n);renderFullList()}};q('#deleteAutoGroup').onclick=function(){var c=selectedCategory(),g=selectedGroup();if(g.id&&confirm(g.name+' 그룹과 항목을 삭제할까요?')){deleteLibraryGroup(c,g.id);renderFullList();renderGroups();refresh()}};
q('#autoWorkPickerModal').classList.add('hidden');
q('#autoDataCopyright').oninput=function(){
 var settings=state.autoSettings;
 if(settings.searchByPickedWork){
  setEntrySearch('');
  settings.searchByPickedWork=false;
  renderFullList();
 }
 settings.characterAddWork=this.value;
};
q('#autoDataWorkPick').onclick=function(){openWorkPicker('autoDataCopyright')};
q('#autoEditWorkPick').onclick=function(){openWorkPicker('autoEditCopyright')};
q('#autoWorkSearch').oninput=renderWorkChoices;
q('#closeAutoWorkPicker').onclick=function(){q('#autoWorkPickerModal').classList.add('hidden')};
q('#saveAutoData').onclick=function(){
 var promptValue=q('#autoDataPrompt').value.trim();
 if(!promptValue){toast('추가할 프롬프트를 입력해 주세요.');return}
 var c=selectedCategory(),work=c==='characters'?q('#autoDataCopyright').value:'';
 if(c==='characters')state.autoSettings.characterAddWork=work;
 var e=saveEntry(c,promptValue,work,'');
 if(!e){if(!selectedGroup().id)toast('그룹을 선택해 주세요.');return}
 q('#autoDataPrompt').value='';
 if(c!=='characters'||!state.autoSettings.searchByPickedWork){
  setEntrySearch('');
  searchAllGroups=false;
  q('#autoEntrySearchAll').checked=false;
 }
 fullPage=Number.MAX_SAFE_INTEGER;
 renderFullList();renderGroups();refresh();toast('항목을 추가했습니다.');
};
q('#autoDataPrev').onclick=function(){fullPage--;renderFullList()};q('#autoDataNext').onclick=function(){fullPage++;renderFullList()};q('#deleteAutoEntry').onclick=function(){var c=selectedCategory(),g=selectedGroup(c),e=g.entries.find(function(x){return x.id===editingId});if(e&&confirm(e.prompt+' 태그를 삭제할까요?')){removeEntry(c,e.id);q('#autoEditModal').classList.add('hidden');renderFullList();renderGroups();refresh()}};q('#cancelAutoEdit').onclick=function(){q('#autoEditModal').classList.add('hidden')};q('#confirmAutoEdit').onclick=function(){var e=saveEntry(selectedCategory(),q('#autoEditPrompt').value,q('#autoEditCopyright').value,editingId);if(e){q('#autoEditModal').classList.add('hidden');renderFullList();renderGroups();refresh();toast('태그를 수정했습니다.')}};
q('#autoEntrySearch').oninput=function(){
 if(selectedCategory()==='characters')state.autoSettings.searchByPickedWork=false;
 entrySearch=this.value;fullPage=0;renderFullList();
};
q('#autoEntrySearchAll').onchange=function(){searchAllGroups=this.checked;fullPage=0;renderFullList()};
q('#cancelAutoGroupAction').onclick=closeGroupActions;q('#renameAutoGroupAction').onclick=function(){var g=actionGroupValue(),c=actionGroup&&actionGroup.category;closeGroupActions();if(g)renameGroup(c,g)};q('#deleteAutoGroupAction').onclick=deleteActionGroup;q('#editAutoGroupEntries').onclick=function(){if(!actionGroup)return;var c=actionGroup.category,groupId=actionGroup.id;closeGroupActions();q('#autoDataCategory').value=c;openFullList(groupId)};
q('#importAutoFile').onclick=function(){q('#autoFileInput').click()};q('#autoFileInput').onchange=function(){if(this.files&&this.files[0])importFile(this.files[0]);this.value=''};
q('#autoPause').onclick=function(){if(run.paused)resumeRun();else pauseRun()};
q('#autoEditCount').onclick=function(){
 if(!run.paused)return;
 if(window.NAIDuo&&NAIDuo.active()){q('#duoSettings').click();return;}
 openPanel(4);
 var input=q(state.autoSettings.infinite?'#autoInfinite':'#autoCount',panelContent);
 if(input.scrollIntoView)input.scrollIntoView({block:'center'});
 input.focus();if(!state.autoSettings.infinite&&input.select)input.select();
};
q('#auto').onclick=function(){if(run.active)stopRun('사용자 중단');else startRun()};
// Read the effective library without re-normalizing groups or changing the random draw.
function forEachSuggestion(visit) {
 CATS.forEach(function(category) {
  var c=category.key, edits=state.autoSettings.builtinEdits[c]||{};
  state.autoLibrary.groups[c].forEach(function(group) {
   group.entries.forEach(function(entry) { visit(entry,c,true); });
  });
  builtinGroups(c).forEach(function(group) {
   var overrides=edits[group.id]||{};
   group.entries.forEach(function(entry) {
    var custom=entry.builtinKey.startsWith('added:')||Object.hasOwnProperty.call(overrides,entry.builtinKey);
    visit(entry,c,custom);
   });
  });
 });
}
window.NAIAutoUI={
 forEachSuggestion:forEachSuggestion,
 builtinCharacterNames:function(){return BUILTIN.characters.concat(BUILTIN2.characters).map(function(e){return e.prompt;});},
 categories:CATS.slice(),ensureState:resetLibrary,copyrightGroups:works,characterPool:characterPool,activePool:activePool,applyCopyrightSearch:applySearch,clearCopyrightFilter:function(){setCopyright([])},setCategoryEnabled:setCategoryEnabled,setGroupEnabled:setGroupEnabled,setEntryEnabled:setEntryEnabled,libraryGroups:groups,characterCatalog:characterCatalog,characterIdentity:characterIdentity,appendCharacterTags:appendCharacterTags,appendRandomPrompt:appendRandomPrompt,renameLibraryGroup:renameLibraryGroup,deleteLibraryGroup:deleteLibraryGroup,openData:openData,openCharacterCategoryData:openCharacterCategoryData,generateRandom:generateRandom,generatePreviewRandom:generatePreviewRandom,addLastPromptAsCharacter:addCharacter,addGroup:addGroup,saveLibraryEntry:saveEntry,removeLibraryEntry:removeEntry,setCharacterRandomCategories:setCharacterRandomCategories,openCharacterRandomSettings:openCharacterRandomSettings,buildRequest:requestObject,renderPanel:renderPanel4,renderPreview:renderPreview,openPreview:openPreview,closePreview:closePreview,closeTopModal:closeTop,isRunning:function(){return run.active},mixStatus:mixStatus,updateMix:updateMix,pause:pauseRun,resume:resumeRun,start:startRun,stop:stopRun,nextFromNativeTimer:nextFromNativeTimer,stopFromNotification:function(){stopRun('알림에서 중단')},stopFromNativeError:function(){if(run.active)finishRun('백그라운드 알림 오류')},onNotificationPermissionResult:function(granted){if(granted===true)startRun();else toast('알림 권한이 필요합니다.')},openFullList:openFullList,searchEntries:function(text,all){entrySearch=String(text||'');searchAllGroups=all===true;fullPage=0;renderFullList()},parseText:parseText};
}());
