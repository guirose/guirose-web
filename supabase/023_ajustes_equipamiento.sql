-- Estructura
-- "pies" admite 2 decimales
alter table public.accesorios
  alter column pies type numeric(6,2);

-- Columna nueva "marca"
alter table public.accesorios
  add column marca text
  constraint accesorios_marca_check
  check (marca is null or char_length(marca) between 1 and 40);

grant select (marca) on public.accesorios to anon, authenticated;
grant select (marca), insert (marca), update (marca) on public.accesorios to service_role;

alter table public.modelo_accesorios
  drop constraint modelo_accesorios_grupo_check;
alter table public.modelo_accesorios
  add constraint modelo_accesorios_grupo_check
  check (grupo in ('helice', 'cable', 'llave', 'extension', 'bateria'));

-- rubros por accesorios
create table public.accesorio_usos (
  accesorio_id bigint   not null references public.accesorios (id) on delete cascade,
  uso_id       smallint not null references public.usos (id),
  primary key (accesorio_id, uso_id)
);

alter table public.accesorio_usos enable row level security;

create policy "Ver usos de accesorios" on public.accesorio_usos
  for select to anon, authenticated
  using (
    exists (select 1 from public.accesorios a
             where a.id = accesorio_usos.accesorio_id and a.activo)
    and exists (select 1 from public.usos u
                 where u.id = accesorio_usos.uso_id and u.activo)
  );

revoke all on public.accesorio_usos from anon, authenticated, service_role;
grant select on public.accesorio_usos to anon, authenticated;
grant select, insert, update on public.accesorio_usos to service_role;

create trigger historial
  after insert or update or delete on public.accesorio_usos
  for each row execute function public.catalogo_registrar('accesorio_id', 'uso_id');

-- Datos
begin;

-- Cable de aceleración: la marca sale del nombre y va en su campo
update public.accesorios
   set marca = variante,
       variante = null,
       nombre = 'Cable de aceleración y cambios'
 where id in (18, 19, 20, 21, 22, 23, 24);

-- Interruptor con llave -> Arnés de control (los pies 30 y 40 se quedan)
update public.accesorios
   set nombre = 'Arnés de control'
 where id in (25, 26);

-- Cables de batería: calibre y largo (60 a 150 HP)
update public.accesorios
   set variante = '4 AWG', pies = 12
 where id = 4;

-- Mangueras de combustible: el largo sale del nombre y queda en "pies"
update public.accesorios
   set nombre = 'Kit de manguera de combustible', variante = null
 where id = 7;
update public.accesorios
   set nombre = 'Manguera de combustible', variante = '3/8″'
 where id = 35;

-- Manguera corrugada, en "Tu motor"
update public.accesorios
   set pies = 4.92
 where id in (37, 41, 42);
update public.familias
   set sistema = null, orden = 25
 where familia = 'manguera-corrugada';

-- Baterías
-- 60 HP: las dos pasan a "medida a elegir" (13 y 17 placas)
update public.modelo_accesorios
   set categoria = 'medida', grupo = 'bateria'
 where accesorio_id = 15;

insert into public.modelo_accesorios
       (modelo_id, accesorio_id, categoria, grupo, cantidad, orden)
select modelo_id, 34, 'medida', 'bateria', 1, orden
  from public.modelo_accesorios
 where accesorio_id = 15;

-- 75 a 200 HP: la de 17 placas pasa de opcional a obligatoria
update public.modelo_accesorios
   set categoria = 'obligatorio'
 where accesorio_id = 34 and categoria = 'opcional';

commit;