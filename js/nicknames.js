import { pick, shuffle } from './utils.js';

// ===================== 4. База нікнеймів (7.3) =====================
// Гендерно нейтральні, без імен, брендів і знаменитостей.
const NICK_DB = {
  ready: [
    'kiwi.cloud', 'mochi_04', 'sleepy.noodle', 'pixelpebble', 'froggyfroggy', 'not.a.pebble', 'its.just.toast', 'cosmo.kiwi', 'peachy.static', 'sunny.dumpling',
    'velvet.moth', 'lil.cactus', 'x_mochi_x', 'bluuue.sky', 'noodle.exe', 'pebble.irl', 'cloudy_days_', 'matcha.mood', 'waffle__', 'boba.xo',
    'mangooo', 'static.bloom', 'pixel_cloud_', 'kiwi2009', 'snail.mail.only', 'moss.and.mist', 'orbit.snack', 'comet.crumbs', 'teacup.thunder', 'sock.drawer',
    'raccoon.energy', 'capybara.chill', 'axolotl.irl', 'otterly.sleepy', 'beanie.weather', 'rainy.radio', 'lofi.lagoon', 'glitch.garden', 'crayon.cosmos', 'doodle.cave',
    'pudding.planet', 'sprinkle.storm', 'marble.moon', 'velvet.void', 'acorn.archive', 'pinecone.post', 'puddle.hopper', 'cozy.cactus', 'fuzzy.fern', 'wobbly.walrus',
    'goofy.gecko', 'sleepy.sloth', 'dizzy.dino', 'grumpy.toad', 'bouncy.bean', 'crispy.cloud', 'soggy.toast', 'sparkly.snail', 'misty.moth', 'chonky.pigeon',
    'smol.turnip', 'zesty.lime', 'mellow.melon', 'quiet.kettle', 'loud.lemon', 'tiny.teapot', 'the.noodle.club', 'its.mango.time', 'not.so.sunny', 'lilpickle',
    'x_froggy_x', 'cactus_x', 'nebula__', 'dumpling.xo', 'pebble.exe', 'kettle.irl', 'moonbeam_02', 'tofu_2011', 'fern.2008', 'static_404',
    'comet777', 'pixel.dust', 'oat.milk.only', 'bean.there', 'toast.and.jam', 'jam.session', 'pickle.party', 'plum.pixels', 'lemon.drop', 'matcha.mochi',
    'snack.orbit', 'cloud.nine.ish', 'sunny.side.up', 'radish.radio', 'turnip.tuesday', 'miso.happy', 'wasabi.wave', 'yuzu.yawn', 'boba.bubble', 'crumpet.club',
    'scone.zone', 'muffin.mode', 'bagel.bytes', 'pretzel.logic', 'taco.cloud', 'ramen.rain', 'udon.know', 'tofu.tornado', 'dango.dreams', 'onigiri.orbit',
    'gyoza.galaxy', 'bao.bun.bun', 'kimchi.comet', 'mochi.meteor', 'sushi.static', 'frog.in.a.hat', 'snail.speed', 'moth.to.lamp', 'owl.be.there', 'duck.duck.pixel',
    'loose.goose', 'hedgehog.hugs', 'sloth.mode', 'otter.space', 'penguin.pebble', 'puffin.puff', 'walrus.waltz', 'narwhal.nap', 'squid.ink', 'octo.doodle',
    'jelly.drift', 'crab.walk', 'shrimp.chips', 'lobster.lofi', 'axolotl.blep', 'cosmic.crumb', 'starry.sock', 'orbit.otter', 'rocket.radish', 'lunar.lettuce',
    'solar.sprout', 'eclipse.egg', 'meteor.muffin', 'galaxy.gum', 'teal.teapot', 'indigo.ink', 'lilac.lamp', 'lavender.loop', 'mauve.moss', 'rust.robot',
    'golden.gourd', 'copper.kettle', 'charcoal.cat', 'onyx.owl', 'obsidian.orb', 'neon.newt', 'pastel.pixel', 'sepia.snail', 'khaki.koala', 'ochre.otter',
    'cobalt.comet', 'azure.acorn', 'velvet.button', 'static.sock', 'pixel.pillow', 'blanket.burrito', 'teacup.tide', 'kettle.kite', 'crayon.cloud', 'cassette.cat',
    'vinyl.vibes', 'floppy.frog', 'lantern.leaf', 'candle.comet', 'mirror.moss', 'compass.cloud', 'kite.kiwi', 'balloon.bean', 'bubble.bath.only', 'marble.mango',
    'puzzle.pebble', 'dice.dumpling', 'sleepy.static', 'dreamy.dumpling', 'cozy.comet', 'comfy.cloud', 'gloomy.gourd', 'moody.moon', 'chill.chips', 'lazy.lemon',
    'sneaky.snail', 'silly.sprout', 'fluffy.fog', 'squishy.squid', 'crunchy.leaf', 'sticky.jam', 'shiny.shell', 'glowy.gecko', 'foggy.fern', 'giddy.goose',
    'snappy.crab', 'zippy.zebra', 'jolly.jelly', 'merry.mochi', 'happy.hippo', 'calm.koala', 'wild.walnut', 'tiny.tadpole', 'chunky.chipmunk', 'salty.seal',
    'sour.plum', 'tangy.tangerine', 'frosty.fox', 'toasty.toad', 'breezy.bee', 'stormy.sparrow', 'windy.wombat', 'curious.cactus', 'weird.waffle', 'odd.otter',
    'random.radish', 'lucky.lychee', 'not.a.robot', 'its.the.moss', 'the.last.dumpling', 'lil.moth', 'lilnoodle', 'x_pixel_x', 'kiwi_x', 'mochi.exe',
  ],
  words: {
    food: `kiwi mango peach mochi noodle dumpling waffle pancake muffin donut bagel pretzel nacho taco burrito sushi ramen udon tofu boba latte
      matcha cocoa toast butter jam pickle lemon lime melon berry plum pear fig grape papaya guava lychee coconut banana cereal popcorn nugget
      biscuit crumpet scone crepe churro gelato sorbet sundae sprinkle caramel toffee fudge brownie cupcake macaron pudding custard syrup maple
      cinnamon nutmeg mint chai soda radish turnip carrot pea bean sprout onion garlic potato tater corn kale beet leek squash pumpkin peanut
      cashew almond walnut pistachio dango onigiri bento gyoza bao kimchi miso wasabi yuzu tamago croissant baguette brioche pesto ravioli gnocchi
      pizza salsa falafel hummus pita samosa oat oatmeal granola yogurt cheese tangerine apricot nectarine mandarin kumquat persimmon pomelo
      quince rhubarb lettuce gourd waffles nachos dumplings pancakes`,
    nature: `cloud mist fog breeze pebble stone moss fern leaf petal acorn pinecone meadow forest grove canyon cliff lagoon tide wave shore dune
      desert tundra glacier frost snow snowflake icicle puddle creek pond lake ocean reef kelp seashell sand mud bloom twig branch bark root thorn
      cactus bamboo lotus orchid cedar birch oak pine spruce sunflower dandelion thistle nettle mushroom shroom truffle storm thunder lightning
      rainbow drizzle sleet hail volcano island valley hill mountain peak summit cave crater flame spark smoke dew raindrop sunset sunrise horizon
      prairie marsh swamp bog fjord geyser boulder gravel quartz pollen nectar seedling sapling vine lichen algae waterfall hurricane tornado
      monsoon blizzard avalanche iceberg sky`,
    animals: `froggy frog toad newt gecko lizard turtle tortoise snail slug bee bumblebee moth beetle ant cricket otter badger ferret hamster gerbil
      bunny rabbit hare fox wolf bear panda koala sloth lemur llama alpaca goat sheep lamb cow piggy duck duckling goose swan owl crow raven
      finch sparrow pigeon parrot penguin puffin seal walrus whale dolphin orca shark squid octopus jellyfish crab shrimp lobster axolotl platypus
      capybara hedgehog porcupine mole mouse bat deer moose elk bison yak camel zebra giraffe hippo rhino tiger kitten cat puppy pup doggo pony
      unicorn dragon dino raptor wombat quokka meerkat possum raccoon skunk chipmunk squirrel worm caterpillar butterfly firefly tadpole minnow
      guppy koi tuna sardine eel starfish urchin manatee narwhal pelican flamingo toucan hornet gnu ibex lynx ocelot mantis cicada dragonfly
      seahorse pufferfish stingray anglerfish`,
    space: `cosmo cosmic comet star starry nebula galaxy orbit rocket astro lunar moon moony solar sunny sunbeam eclipse meteor asteroid planet
      stardust galactic zenith quasar pulsar cosmonaut ufo alien satellite gravity void vortex celestial starlight moonbeam sunspot supernova
      blackhole wormhole spaceship rover telescope cosmos astral parsec photon neutron proton ion atom plasma orbiter lander module starfield
      moonlight moonwalk spacedust rocketship`,
    colors: `blue teal cyan aqua navy indigo lilac lavender mauve magenta rust golden gold silver bronze copper beige cream ivory gray grey slate
      charcoal ink onyx obsidian jet white black crimson maroon burgundy neon pastel chroma hue tint sepia khaki ochre mustard cobalt azure
      cerulean turquoise emerald viridian umber taupe vanilla periwinkle chartreuse fuchsia denim graphite pewter`,
    objects: `pixel static velvet button sock mitten pillow blanket teacup kettle spoon ladle pencil crayon marker eraser notebook sticker stamp
      envelope postcard cassette vinyl record radio joystick floppy disk modem router cable battery lamp lantern candle mirror window door key
      clock compass map globe kite balloon bubble marble yoyo puzzle domino dice token coin crystal prism gem bead ribbon thread yarn sweater
      hoodie beanie scarf boots sneaker backpack umbrella raincoat bucket shovel broom sponge soap towel slipper pajama teapot mug jar bottle
      cork straw napkin bowl ladder rope anchor sail paddle raft canoe tent magnet gadget widget gizmo robot glitch byte cache emoji meme gif
      synth pager keyboard cursor folder lofi wifi cardboard origami confetti glitter doodle scribble sketch canvas paint brush easel chalk vase plant`,
    moods: `sleepy dreamy cozy comfy gloomy moody chill chilly lazy sneaky silly goofy wobbly bouncy fluffy fuzzy squishy crunchy crispy soggy
      sticky sparkly glittery shiny glowy misty foggy dizzy giddy grumpy snappy zippy jolly merry happy mellow calm quiet loud wild tiny smol
      chonky chunky salty sweet sour zesty tangy frosty toasty breezy cloudy rainy stormy windy sleepless restless curious weird odd random lucky
      clumsy nerdy geeky artsy crafty lowkey soft gentle brave bold shy sly witty quirky zany wacky kooky spooky eerie ghostly hollow lost faded
      hazy blurry glitchy retro vintage analog digital cyber awkward snoozy hungry cranky peppy jumpy loopy wiggly squiggly twisty swirly sparky
      zappy buzzy fizzy bubbly gooey crumbly melty drowsy floaty wavy spiky pointy bumpy lumpy dusty rusty scruffy tidy messy nifty groovy funky
      jazzy cheeky plucky dorky sad mild humble`,
  },
  prefixes: ['the.', 'its.', 'not.', 'lil', 'lil.', 'x_'],
  suffixes: ['_x', '__', '.xo', '.irl', '.exe'],
  // Заборонені слова: гендерно забарвлені, образливі тощо.
  bannedSubstr: ['girl', 'boy', 'queen', 'princ', 'babe', 'daddy', 'mommy', 'mama', 'papa', 'sexy', 'lady', 'wife', 'husband', 'dude', 'bitch',
    'slut', 'whore', 'fuck', 'shit', 'dick', 'cock', 'puss', 'porn', 'nude', 'naked', 'xxx', 'nazi', 'kill', 'drug', 'weed'],
  bannedTokens: ['king', 'bro', 'bros', 'sis', 'man', 'men', 'guy', 'guys', 'gal', 'gals', 'mom', 'dad', 'miss', 'mr', 'mrs', 'ms', 'son', 'bae',
    'hun', 'gf', 'bf', 'him', 'her', 'his', 'hers', 'she', 'he', 'ass', 'cum', 'sex', 'hot', 'milf', 'lord', 'duke', 'sir', 'madam', 'lad', 'lass',
    'bride', 'groom', 'diva', 'belle', 'beau', 'hunk', 'stud', 'baby', 'hoe', 'anal', 'die'],
};

export function nickError(n) {
  if (!n) return 'empty';
  if (n.length > 30) return 'long';
  if (/[^a-z0-9._]/.test(n)) return 'chars';
  if (n.startsWith('.') || n.endsWith('.')) return 'dot';
  if (n.includes('..')) return 'dots';
  return '';
}
function nickBanned(n) {
  const flat = n.replace(/[._0-9]/g, '');
  if (NICK_DB.bannedSubstr.some((w) => flat.includes(w))) return true;
  return n.split(/[._0-9]+/).filter(Boolean).some((t) => NICK_DB.bannedTokens.includes(t));
}

export const Nick = (() => {
  const words = [...new Set(Object.values(NICK_DB.words).flatMap((s) => s.split(/\s+/)).filter(Boolean))]
    .filter((w) => /^[a-z]+$/.test(w) && !nickBanned(w));
  const shortWords = words.filter((w) => w.length <= 7);
  const ready = NICK_DB.ready.filter((n) => !nickError(n) && !nickBanned(n));
  let pool = shuffle([...ready]);
  const used = new Set();
  const w = () => pick(words);
  const digits = () => {
    const r = Math.random();
    if (r < 0.4) return String(1996 + Math.floor(Math.random() * 17));
    if (r < 0.8) return String(Math.floor(Math.random() * 100)).padStart(2, '0');
    return pick(['7', '9', '11', '13', '21', '22', '23', '24', '25', '99', '101', '111', '123', '222', '333', '404', '555', '777', '808', '999']);
  };
  const stretch = (x) => {
    const idx = [...x].map((c, i) => ('aeiouy'.includes(c) ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return x + x[x.length - 1].repeat(2);
    const i = pick(idx.slice(-2));
    return x.slice(0, i + 1) + x[i].repeat(1 + Math.floor(Math.random() * 2) + 1) + x.slice(i + 1);
  };
  const templates = [
    [3, () => w() + pick(['', '', '_', '.']) + digits()],                       // kiwi2009, mochi_04
    [3, () => w() + '.' + w()],                                                  // sunny.noodle
    [2, () => w() + '_' + w() + pick(['', '_'])],                                // pixel_cloud_
    [2, () => stretch(w()) + pick(['', '', '.' + w(), '_' + digits()])],        // mochiii, bluuue.sky
    [2, () => {                                                                   // the. / its. / not. / lil / x_…_x
      const p = pick(NICK_DB.prefixes);
      if (p === 'x_') return 'x_' + w() + '_x';
      return p + w() + (Math.random() < 0.25 ? '.' + w() : '');
    }],
    [2, () => w() + pick(NICK_DB.suffixes)],                                     // _x, __, .xo, .irl, .exe
    [1, () => { const a = pick(shortWords); return a + pick(['', '', '.', '_']) + a; }], // froggyfroggy
  ];
  const totalWeight = templates.reduce((s, t) => s + t[0], 0);
  function fromTemplate() {
    let r = Math.random() * totalWeight;
    for (const [wt, fn] of templates) { if ((r -= wt) <= 0) return fn(); }
    return templates[0][1]();
  }
  function generate() {
    for (let i = 0; i < 400; i++) {
      const n = (pool.length && Math.random() < 0.3) ? pool.pop() : fromTemplate();
      if (nickError(n) || nickBanned(n) || used.has(n)) continue;
      used.add(n);
      return n;
    }
    let n;
    do n = w() + '.' + String(Math.floor(Math.random() * 1e6)); while (used.has(n));
    used.add(n);
    return n;
  }
  return { generate, words, ready, used };
})();

