-- Empty on purpose. The Big Bad in phases (#181) took this number on staging, and the seasons went live
-- before it. Production has to pass this number, so that later migrations keep their order; the phases
-- arrive there with a later migration of their own.
select 1;
