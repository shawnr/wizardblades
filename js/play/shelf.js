// The books in the Island Library. Every one is in the public domain in the United States, in the edition made
// by Standard Ebooks (standardebooks.org), which gives its own work to the public domain too (CC0).
// The downloads are links to their site, in every format they make: they ask robots not to fetch the files, so we
// hold no copies. `se` is the book's path there (the full one: a translated or illustrated book has a third part).
// The blurbs are our own. `note` is a plain warning for a book that carries old
// prejudices. `crate` books can be had before the first room is finished.
const SITE = 'https://standardebooks.org/ebooks/';
export const pageOf = b => SITE + b.se;
export const readOnline = b => `${SITE}${b.se}/text/single-page`;
// what Standard Ebooks makes of every book, in the order most people want them
export const FORMATS = [
  {key:'epub', name:'EPUB', says:'Apple Books, Google Play Books and most readers', end:'.epub'},
  {key:'kindle', name:'Kindle', says:'azw3, for Kindle devices and apps', end:'.azw3'},
  {key:'kobo', name:'Kobo', says:'kepub, for Kobo devices and apps', end:'.kepub.epub'},
  {key:'advanced', name:'Advanced EPUB', says:'newest features, for readers that can show them', end:'_advanced.epub'},
];
export const fileOf = (b, f) => `${SITE}${b.se}/downloads/${b.se.replaceAll('/', '_')}${f.end}`;
export const BOOKS = [
  {id:'conan-stories', wing:'library_reading', se:'robert-e-howard/conan-stories', title:'Conan Stories', author:'Robert E. Howard', year:'1932 on', col:'#a8362c', crate:true,
    blurb:'A large man solves problems with a sword. The problems include giant snakes, wicked sorcerers and other people’s jewels.', note:'Full of the racism and the helpless women common in the pulp magazines of its day.'},
  {id:'the-well-at-the-worlds-end', wing:'library_reading', se:'william-morris/the-well-at-the-worlds-end', title:'The Well at the World’s End', author:'William Morris', year:'1896', col:'#3c7a4a',
    blurb:'The youngest prince sneaks out to find a magic well. It is long, leafy and in no hurry at all. Tolkien and Lewis both read Morris closely.'},
  {id:'phantastes', wing:'library_reading', se:'george-macdonald/phantastes', title:'Phantastes', author:'George MacDonald', year:'1858', col:'#6a4aa8', crate:true,
    blurb:'Anodos wakes up to find his bedroom carpet has turned into a meadow, and walks off into Fairy Land. Mind the ash tree.'},
  {id:'the-princess-and-curdie', wing:'library_reading', se:'george-macdonald/the-princess-and-curdie', title:'The Princess and Curdie', author:'George MacDonald', year:'1883', col:'#c0883a',
    blurb:'A miner’s boy can feel what sort of beast a person is becoming by shaking hands. He sets off to save a king, with a pack of very odd animals.'},
  {id:'five-children-and-it', wing:'library_reading', se:'e-nesbit/five-children-and-it', title:'Five Children and It', author:'E. Nesbit', year:'1902', col:'#d8a83c',
    blurb:'Five children dig up a grumpy sand fairy who grants one wish a day. Every single wish goes wrong by teatime.', note:'One chapter has clumsy stereotypes of Romani people, and another of Native Americans.'},
  {id:'the-blazing-world', wing:'library_reading', se:'margaret-cavendish/the-blazing-world', title:'The Blazing World', author:'Margaret Cavendish', year:'1666', col:'#d8643c',
    blurb:'A lady walks through the North Pole into another world, becomes its Empress, and holds meetings with bear-men and worm-men. The author turns up too.'},
  {id:'vathek', wing:'library_reading', se:'william-beckford/vathek/samuel-henley', title:'Vathek', author:'William Beckford', year:'1786', col:'#7a2c5a',
    blurb:'A greedy caliph builds a tower to spy on heaven, then takes a bargain from below. His mother is worse.', note:'A European fantasy of the Middle East, with the cruelty and clichés of its time.'},
  {id:'the-crock-of-gold', wing:'library_reading', se:'james-stephens/the-crock-of-gold', title:'The Crock of Gold', author:'James Stephens', year:'1912', col:'#4a8a5c',
    blurb:'Two philosophers in a dark wood, their formidable wives, some offended leprechauns and the god Pan. Nobody stops talking, happily.'},
  {id:'on-a-pincushion', wing:'library_reading', se:'mary-de-morgan/on-a-pincushion', title:'On a Pincushion', author:'Mary De Morgan', year:'1877', col:'#c85a80',
    blurb:'A brooch, a bracelet and a pin pass the time telling each other fairy tales. Vanity is dealt with firmly.'},
  {id:'through-the-looking-glass', wing:'library_reading', se:'lewis-carroll/through-the-looking-glass/john-tenniel', title:'Through the Looking-Glass', author:'Lewis Carroll', year:'1871', col:'#3c6ab8', crate:true,
    blurb:'Alice climbs through a mirror into a chess game played by people who argue about words. Contains one Jabberwock.'},
  {id:'the-emerald-city-of-oz', wing:'library_reading', se:'l-frank-baum/the-emerald-city-of-oz', title:'The Emerald City of Oz', author:'L. Frank Baum', year:'1910', col:'#2c9a6a',
    blurb:'The Nome King digs a tunnel to invade Oz. Dorothy, meanwhile, takes her aunt and uncle on a tour of towns made of paper, buns and jigsaw puzzles.'},
  {id:'the-wonderful-visit', wing:'library_reading', se:'h-g-wells/the-wonderful-visit', title:'The Wonderful Visit', author:'H. G. Wells', year:'1895', col:'#7a9ac8',
    blurb:'A vicar out hunting a rare bird shoots down an angel by mistake. The angel is polite about it. The village is not.'},
  {id:'zuni-folktales', wing:'library_reading', se:'frank-hamilton-cushing/zuni-folktales', title:'Zuni Folktales', author:'Frank Hamilton Cushing', year:'1901', col:'#b8683c',
    blurb:'Stories of the Zuni people: clever coyotes, prayer-sticks, giants, and a turkey girl who stays out too late.', note:'Written down by an outsider in the 1880s, who retold these stories in his own style. The stories belong to the Zuni people.'},
  {id:'forster-short-fiction', wing:'library_reading', se:'e-m-forster/short-fiction', title:'Short Fiction', author:'E. M. Forster', year:'1903 on', col:'#5a7a8c',
    blurb:'A horse-drawn bus that goes to heaven, a hedge you can climb through, and “The Machine Stops”, where everybody lives indoors and only talks by screen.'},
  {id:'baron-munchausen', wing:'library_reading', se:'rudolph-erich-raspe/the-surprising-adventures-of-baron-munchausen', title:'The Surprising Adventures of Baron Munchausen', author:'Rudolph Erich Raspe', year:'1785', col:'#8c5a2c',
    blurb:'A baron explains how he rode a cannonball and visited the Moon twice. He would like it known that every word is true.', note:'A few of the tall tales have ugly period views of people from other countries.'},
];
