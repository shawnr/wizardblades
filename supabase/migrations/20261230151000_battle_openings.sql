-- Battle results and the Big Bad emails stop opening with "In this year" too (Shawn, Dec 30), like the tower logs
-- and the Chronicle before them. Their words are kept in wb.foes and wb.bigbad_variants and read out each time,
-- so battles already fought lose the opening as well. No ending opens with a name (a hero's %s comes later), so
-- each can take a capital.
update wb.foes set rout = wb.fill(wb.log_line(rout), '{}'), standoff = wb.fill(wb.log_line(standoff), '{}'), mess = wb.fill(wb.log_line(mess), '{}');
update wb.bigbad_variants set rout = wb.fill(wb.log_line(rout), '{}'), standoff = wb.fill(wb.log_line(standoff), '{}'), mess = wb.fill(wb.log_line(mess), '{}');
