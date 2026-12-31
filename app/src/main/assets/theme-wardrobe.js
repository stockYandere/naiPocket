// Original combinations. Fashion references from pixivision:
// https://www.pixivision.net/ja/a/10787 (ruffled swimwear), /en/a/10883 (one-piece),
// /en/a/8813 (camisoles), /ja/a/10959 (loungewear).
// Only built-in outfit fields use @location-specific sets. Resolve them when
// expanding the catalog so search, favorites, role swaps and editing agree.
(function(){
  'use strict';
  const sets={
    swim:[
      'white bikini, frilled bikini', 'blue one-piece swimsuit, halterneck',
      'floral print bikini, bikini skirt', 'black one-piece swimsuit, backless swimsuit',
      'striped bikini, bikini shorts', 'pink one-piece swimsuit, frilled one-piece swimsuit',
      'aqua bikini, bow bikini', 'white one-piece swimsuit, off-shoulder one-piece swimsuit',
      'yellow bikini, halterneck', 'two-tone swimsuit, one-piece swimsuit',
      'sailor bikini, bikini skirt', 'red one-piece swimsuit, criss-cross halter'
    ],
    sleep:[
      'pajamas, lace-trimmed camisole, frilled shorts', 'pink nightgown, spaghetti strap',
      'blue pajamas, sleeveless, white shorts', 'white camisole, dolphin shorts',
      'frilled nightgown, bare shoulders', 'pajamas, polka dot camisole, pink shorts',
      'blue nightgown, lace trim', 'pajamas, bow camisole, striped shorts',
      'pink camisole, white shorts, frills', 'white nightgown, shoulder strap'
    ],
    lounge:[
      'ribbed tank top, dolphin shorts', 'off-shoulder shirt, denim shorts',
      'frilled camisole, white shorts', 'crop top, dolphin shorts',
      'single bare shoulder, oversized shirt, shorts', 'blue camisole, frilled shorts',
      'white tank top, black shorts', 'sleeveless hoodie, dolphin shorts',
      'striped camisole, high-waist shorts', 'loose shirt, off shoulder, pink shorts'
    ],
    date:[
      'dongtan dress, grey dress, sleeveless', 'floral print dress, off-shoulder dress',
      'halter dress, blue dress', 'white camisole, high-waist skirt',
      'ribbed dress, sleeveless dress, brown dress', 'off-shoulder shirt, pleated skirt',
      'black dress, single-shoulder dress', 'sundress, lace trim, bare shoulders',
      'dongtan dress, ribbed dress, white dress', 'halter shirt, pencil skirt',
      'pink dress, spaghetti strap', 'sleeveless sweater, long skirt'
    ],
    city:[
      'sleeveless shirt, pencil skirt', 'dongtan dress, grey dress, ribbed dress',
      'halter shirt, high-waist pants', 'black dress, sleeveless dress',
      'blouse, short sleeves, pencil skirt', 'ribbed shirt, sleeveless, jeans',
      'dongtan dress, brown dress, sleeveless', 'sleeveless sweater, high-waist skirt',
      'blue dress, pencil dress', 'blouse, sleeveless, long skirt'
    ],
    street:[
      'cropped jacket, open jacket, tank top, denim shorts', 'off-shoulder shirt, miniskirt',
      'sleeveless hoodie, bike shorts', 'halter shirt, baggy pants',
      'crop top, high-waist shorts', 'striped tank top, denim skirt',
      'single-shoulder shirt, jeans', 'camisole, pleated skirt, open cardigan',
      'cropped shirt, cargo pants', 'white tank top, suspender shorts'
    ],
    summer:[
      'white dress, sundress, bare shoulders', 'halterneck, floral print dress',
      'off-shoulder dress, frills', 'blue dress, spaghetti strap',
      'gingham dress, sleeveless dress', 'halter dress, yellow dress',
      'pink dress, off shoulder, lace trim', 'sleeveless dress, sailor collar',
      'sundress, polka dot dress', 'single-shoulder dress, green dress'
    ],
    gala:[
      'backless dress, red dress, halterneck', 'satin dress, single bare shoulder',
      'black dress, off-shoulder dress', 'blue dress, backless dress, criss-cross halter',
      'white dress, strapless dress', 'halter dress, long dress, purple dress',
      'backless dress, satin dress, silver dress', 'cocktail dress, bare shoulders',
      'lace dress, sleeveless dress', 'backless dress, black dress, spaghetti strap'
    ],
    active:[
      'white tank top, dolphin shorts', 'sportswear, crop top, bike shorts',
      'sleeveless hoodie, gym shorts', 'blue tank top, dolphin shorts',
      'cropped shirt, striped shorts', 'sleeveless shirt, bike shorts',
      'sportswear, halter shirt, shorts', 'ribbed tank top, dolphin shorts',
      'sleeveless shirt, side slit shorts', 'crop top, track pants'
    ],
    stage:[
      'off-shoulder dress, frilled dress', 'halter shirt, pleated skirt',
      'crop top, frilled skirt', 'single-shoulder dress, glitter dress',
      'sleeveless dress, ribbon trim', 'strapless dress, layered skirt',
      'criss-cross halter, short dress', 'sleeveless shirt, frilled shorts',
      'off-shoulder shirt, miniskirt', 'backless dress, dress bow'
    ]
  };
  // A set reference starts with $ and can carry extra scene-specific props.
  // Different offsets keep neighboring roles distinct and rotate across beats.
  function resolve(field,setting,beat,role=0){
    if(!field.startsWith('$'))return field;
    const [name,...props]=field.slice(1).split(', ');
    const list=sets[name];
    // Use a stable start per location, including locations with only 3 beats.
    let start=0;
    for(const ch of setting)start=(start*31+ch.charCodeAt(0))%list.length;
    const look=list[(start+beat+role*3)%list.length];
    return [look,...props].join(', ');
  }
  window.NAIThemeWardrobe={resolve};
}());
