alter table public.modelos
  add column nota_interna text
  constraint modelos_nota_interna_largo
    check (nota_interna is null or char_length(nota_interna) <= 1000);

alter table public.accesorios
  add column nota_interna text
  constraint accesorios_nota_interna_largo
    check (nota_interna is null or char_length(nota_interna) <= 1000);

comment on column public.modelos.nota_interna is
  'Solo uso interno del equipo. No se publica en la web.';
comment on column public.accesorios.nota_interna is
  'Solo uso interno del equipo. No se publica en la web.';