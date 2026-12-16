-- Seed data for the pre-launch. Tuning numbers live in wb.config.
insert into wb.config (key, value) values
  ('card_hash', '"cc440c8355076da7634fb18dd6fca0ed6317b52155b1cec635324446788c1ccf"'),
  ('launch_at', '"2027-01-01T08:00:00Z"'),
  ('plot_gap', '120');

-- 194 words for Spells of Return (four are drawn at random)
insert into wb.spell_words (word) values ('acorn'), ('amber'), ('anvil'), ('apricot'), ('badger'), ('bagpipe'), ('banner'), ('barley'), ('beacon'), ('bellows'), ('biscuit'), ('bramble'), ('breeze'), ('bucket'), ('bumble'), ('buttercup'), ('button'), ('candle'), ('candlewick'), ('caramel'), ('carrot'), ('castle'), ('cauldron'), ('cedar'), ('chestnut'), ('chimney'), ('cinder'), ('clover'), ('cobble'), ('comet'), ('copper'), ('cricket'), ('crumpet'), ('crystal'), ('cuckoo'), ('custard'), ('daisy'), ('dandelion'), ('doorknob'), ('dragonfly'), ('drizzle'), ('dumpling'), ('ember'), ('emerald'), ('fable'), ('falcon'), ('feather'), ('fennel'), ('fern'), ('ferret'), ('fiddle'), ('firefly'), ('flagon'), ('flannel'), ('fog'), ('fox'), ('frost'), ('gable'), ('garnet'), ('gherkin'), ('ginger'), ('goblet'), ('goose'), ('gooseberry'), ('gravy'), ('griffin'), ('hammock'), ('harp'), ('hazel'), ('hedgehog'), ('heron'), ('hiccup'), ('honey'), ('hourglass'), ('inkwell'), ('ivy'), ('jam'), ('jasmine'), ('jelly'), ('juniper'), ('kettle'), ('kipper'), ('kite'), ('ladder'), ('lantern'), ('lark'), ('lavender'), ('ledger'), ('lemon'), ('lichen'), ('lilac'), ('lobster'), ('locket'), ('lollipop'), ('lute'), ('magpie'), ('mallow'), ('mango'), ('maple'), ('marble'), ('marmalade'), ('meadow'), ('mitten'), ('moonbeam'), ('moss'), ('muffin'), ('mushroom'), ('nettle'), ('newt'), ('noodle'), ('nutmeg'), ('oak'), ('oatmeal'), ('olive'), ('onion'), ('opal'), ('orchard'), ('otter'), ('owl'), ('paddle'), ('pancake'), ('parchment'), ('parsnip'), ('pebble'), ('pepper'), ('pickle'), ('pigeon'), ('pillow'), ('pinecone'), ('plum'), ('pocket'), ('pond'), ('porridge'), ('potion'), ('pretzel'), ('pudding'), ('puffin'), ('pumpkin'), ('quail'), ('quiche'), ('quill'), ('quince'), ('rabbit'), ('radish'), ('raven'), ('rhubarb'), ('ribbon'), ('riddle'), ('robin'), ('rowan'), ('saffron'), ('sage'), ('sardine'), ('saturday'), ('scarf'), ('scone'), ('shovel'), ('slipper'), ('snail'), ('sorrel'), ('sparrow'), ('spoon'), ('sprocket'), ('squirrel'), ('starling'), ('stew'), ('strudel'), ('sundial'), ('sycamore'), ('teacup'), ('thimble'), ('thistle'), ('thunder'), ('thursday'), ('tinsel'), ('toad'), ('toffee'), ('tuesday'), ('tulip'), ('turnip'), ('umbrella'), ('velvet'), ('vinegar'), ('violet'), ('waffle'), ('walnut'), ('wand'), ('whistle'), ('willow'), ('wombat'), ('wren'), ('yarrow'), ('yodel'), ('zephyr');

-- hashed blocked words (normalized: lowercase, l33t undone, letters only, repeats collapsed)
insert into wb.blocked (hash) values
  ('044eb98b18769b887d5a0258f675e413058b8e9fc9b9786b418bfc6f03f26c98'),
  ('0c44ea5c78ea14dbbecd4e31c800d730ba39f2dade72cb5ef2fdbe31fd150693'),
  ('0ce875d620076b533c6e681abaa0dc5d9a941366bb000a02ec5351f341b96c61'),
  ('1143da2bc54c495c4be31d3868785d39ffdfd56df5668f0645d8f14d47647952'),
  ('12e6274e4309293e2d480272b49a6c7c73a6a6b22678ba226b533c67006c17d1'),
  ('158869a97379229b7681efae9d7f9c9214134e836d649ba53477c0c111414d59'),
  ('17a110e5332848721f27510e1e2bca710a321663bb8a5632e0e46a820fc9e28a'),
  ('17bde8b4064612e266eaa1b5b1dfa054d1e6dd263f66b392159006d2c9a8ae8a'),
  ('22fc75e65a0e9d34324092a7c6a8dba961853294abca4e5914e60c550f48e0c2'),
  ('268651b3ece980102f18871fde07189372961e056f858ca147a28d004f876b03'),
  ('27eb0c4ad7072067f21558908a1d4fd42f43f2c812afb17eee1e9262dd7c80f6'),
  ('2804a1b616988c032869fac66f194ca140e89d14be2300a9576d57bb572328d0'),
  ('2c5468c380cabdf9796722f99e945d6f78857beeb7e56479c237240f351de49e'),
  ('302e7fb4580240c24f37395037d9e3dfbca60b3404b2bd4a3442e7c543bfe808'),
  ('333f7618092958c75b8c5af6f1ec77b42803922a0fc6ff1570a8af3a3aab3b4a'),
  ('33740da8a87dc7defbdbb7d06549dd8d82a33000a25293ceb9af687eb16bef22'),
  ('362234c02fd606c43f7d5411590962016ec17372cd17c089bc85d8aeade6bb50'),
  ('3b1e0d7c5dd45583867e897943e37a940a7e7321022317dd3deea01963ee365e'),
  ('3c8400b402baa7f1b8cac94e00b9b9132bc1ec7d7fcf60bf208dc138aec73393'),
  ('4250c0f1a20027a0a1b05d4557326b2c13dd71b9eac43faeecfd66438220bec0'),
  ('45cd3e1bb472d8e285a160a95f6409ec5ce86102e9caaaf0b63fc11db04ab559'),
  ('47e2597f150a48eb98d6ddb72ce4401844e5cac430ca3245d776f6936fe2d8ec'),
  ('50b78607a33eef75ec5f713a61a732fa723e6a0eeeb32c9fb62a37272ccac9d1'),
  ('63bd9333b1a0b11da8d0b206c4b86cd2a5be63fb5e7b59cc5ac7131f3a257489'),
  ('65ffb1a3641348d624831b48f6342c6e4908a985a92490df02d9cf3067583362'),
  ('6843ca0984504b23cb440d975015b12cfb3d02d7d7d4ea9900d623dd2ff2875c'),
  ('693ee9961bef39c102f077c046c93cc97968f1acbef0a5491e7dfdb69ac842e5'),
  ('70e4043b678ff365b6377e3ceeb5067bc27bbcd03707e17a36b62bf0201340bc'),
  ('7122c9a14ba2d20ebb6ebc763eb8433eee8877a22d84ff75e6056a81bf7cd0ee'),
  ('76b30a2ce85f13c1a38343979a83db153f6a777fb4d9250889aeb0eaa4ce973b'),
  ('77d1228a9f021466f4ee061abbfe704332a34e89b754afad2c05397285b16997'),
  ('906d094291aadde0f21bf6a30e90d18404377e1da233339e443878c840893b23'),
  ('94c6d2e10a76c3134a31abb9a1e0e54feb4fe2b999cc5b788d5e9ef09c59b659'),
  ('98b52c4b6b7d1f48e7477a5ccc10955dd195d0ac5a38c8281bfeb08762634909'),
  ('9915ba2d822280f22c283df4e76584a40e0119fc58f73c5f84d4fdb04d04fa6f'),
  ('a6e9c460a6f6d9bda9b3b2e6d909437a32b7629dede0e897bc382a24d86b499e'),
  ('b1106bd2a8594910c2e8e1c5b0e8cc948694f0fdc5235bfbbc41f5ec3e04d25e'),
  ('b27c1d7f1e7ff7b34e25ac2db5dc5f2fd75b6f0dfa83622e15122a3d78b24b11'),
  ('b81c922678e46b0bf233d07a1d5f70b66efc8323c7dc7c25faf8331b4c3b0d03'),
  ('bb209d506bb8b17815af0e50923c3d8f65985dab91083f026f1881a7430c5cc7'),
  ('bd331fb1d24298f52943034a243a341877957b895f4372b11babb87262904ed6'),
  ('c1cabb6f6e431f9c4dea4c3b3264d6fe3829241d674f3496a2dfff6658f0363e'),
  ('c3de533e9b7fe63b79f648687a30d2861edd92fe7c3cd1f2c485e0a605367624'),
  ('d067075bc9d8def2dabf420279f75462cbe63c40d45bfd4f58db3ef1842a1230'),
  ('eef3bd091670c3447022d619c06ad15de96da72b5a66f28bb8b75d1b1c12a05f'),
  ('f9d0d9b18ae9033a5ea36df19bf279b059e887a9ae785db81117bceaecc95933'),
  ('f9f28846f495daef43d0925a5012603b86f8db43259e88e4639f294804ff8bd1');

-- the chronicle opens
insert into wb.chronicle (at, text, kind) values
  ('2026-12-14 16:00+00', 'In this year the Hourglass was turned over, and the sand began again. Nobody had asked it to.', 'opening'),
  ('2026-12-15 03:00+00', 'Also cards of wood were burned with signs and sent out across the land, and the owls complained of the weight.', 'opening'),
  ('2026-12-15 19:00+00', 'In this year a goose was seen over the Muddled Reaches, flying in a manner that suggested opinions.', 'opening'),
  ('2026-12-16 15:00+00', 'Be it known that the Reaches stand open for the raising of scaffolding. The towers themselves shall rise on the first day of the new year, or thereabouts.', 'opening');
