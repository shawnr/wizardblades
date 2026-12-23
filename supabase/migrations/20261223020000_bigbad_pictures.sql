-- Every Big Bad has a picture of its own now (tools/art/bosses.py), named by its key. Before this,
-- 41 of the 71 had none, so their battles were fought against an empty field. The ones with a band
-- keep it: the crowd marches at the big one's feet.
update wb.bigbad_variants set giant = key;
alter table wb.bigbad_variants alter column giant set not null;
comment on column wb.bigbad_variants.giant is 'its picture: a name in GIANTS (js/figures.js)';
