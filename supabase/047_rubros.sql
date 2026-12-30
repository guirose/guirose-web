begin;

-- 1. Reglas para encender y apagar un rubro
create or replace function public.usos_reglas()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_estaba boolean := tg_op = 'UPDATE' and old.activo;
begin
  if tg_op = 'UPDATE' and new.slug <> old.slug then
    raise exception 'El identificador de un rubro no se puede cambiar.';
  end if;

  if new.activo and not v_estaba
     and not exists (select 1
                       from public.modelo_usos mu
                       join public.modelos m on m.id = mu.modelo_id
                      where mu.uso_id = new.id and mu.nivel = 'recomendado'
                        and m.activo and m.ofrecido) then
    raise exception '«%» todavía no tiene ningún modelo en la web.', new.nombre;
  end if;

  if v_estaba and not new.activo then
    -- si dos personas apagan a la vez, una espera a la otra
    perform pg_advisory_xact_lock(hashtext('usos_reglas'));
    if not exists (select 1 from public.usos u where u.activo and u.id <> new.id) then
      raise exception '«%» es el único rubro activo: no se puede apagar.', new.nombre;
    end if;
  end if;

  return new;
end;
$function$;

revoke execute on function public.usos_reglas() from public, anon, authenticated;

drop trigger if exists usos_reglas on public.usos;
create trigger usos_reglas before insert or update on public.usos
  for each row execute function public.usos_reglas();

-- 2. Foto en la embarcación por potencia, mando y rubro
create table if not exists public.motor_fotos_rubro (
  motor_id bigint   not null references public.motores (id) on delete cascade,
  uso_id   smallint not null references public.usos (id) on delete cascade,
  mando    text     not null check (mando in ('popero', 'remoto')),
  foto     text     not null check (foto ~ '^motores/[a-z0-9_-]+\.(webp|jpg|jpeg)$'
                                    and char_length(foto) <= 200),
  primary key (motor_id, uso_id, mando)
);

create index if not exists motor_fotos_rubro_uso on public.motor_fotos_rubro (uso_id);

create or replace function public.motor_fotos_rubro_reglas()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if exists (select 1 from public.usos u
              where u.id = new.uso_id and u.slug = 'pesca-artesanal') then
    raise exception 'La foto de pesca artesanal se guarda en la potencia.';
  end if;
  if not exists (select 1 from storage.objects o
                  where o.bucket_id = 'catalogo' and o.name = new.foto) then
    raise exception 'La foto de la embarcación no está subida. Vuelve a subirla.';
  end if;
  return new;
end;
$function$;

revoke execute on function public.motor_fotos_rubro_reglas() from public, anon, authenticated;

drop trigger if exists reglas on public.motor_fotos_rubro;
create trigger reglas before insert or update on public.motor_fotos_rubro
  for each row execute function public.motor_fotos_rubro_reglas();

drop trigger if exists historial on public.motor_fotos_rubro;
create trigger historial after insert or update or delete on public.motor_fotos_rubro
  for each row execute function public.catalogo_registrar('motor_id', 'uso_id', 'mando');

-- 3. Quién la lee y quién la cambia
alter table public.motor_fotos_rubro enable row level security;

revoke all on public.motor_fotos_rubro from anon, authenticated, service_role;
grant select on public.motor_fotos_rubro to anon, service_role;
grant select, insert, update, delete on public.motor_fotos_rubro to authenticated;

drop policy if exists "Ver fotos de rubros activos" on public.motor_fotos_rubro;
create policy "Ver fotos de rubros activos" on public.motor_fotos_rubro
  for select to anon
  using (exists (select 1 from public.usos u    where u.id = uso_id and u.activo)
     and exists (select 1 from public.motores m where m.id = motor_id and m.activo));

drop policy if exists "El equipo administra el catalogo" on public.motor_fotos_rubro;
create policy "El equipo administra el catalogo" on public.motor_fotos_rubro
  for all to authenticated
  using ((select public.es_equipo()))
  with check ((select public.es_equipo()));

-- 4. Los 10 modelos de transporte fluvial
do $lista$
declare
  v_uso     smallint := (select id from public.usos where slug = 'transporte-fluvial');
  v_modelos bigint[];
begin
  select array_agg(m.id)
    into v_modelos
    from (values ('2-tiempos', '15MH'),    ('2-tiempos', '25MH'),   ('2-tiempos', '40MH'),
                 ('4-tiempos', '15MH'),    ('4-tiempos', '25MH'),
                 ('4-tiempos', '60ELHGA'), ('4-tiempos', '60ELPT'), ('4-tiempos', '75ELPT'),
                 ('4-tiempos', '115ELPT'), ('4-tiempos', '150ELPT')) as l (tipo, codigo)
    join public.motores mo on mo.tipo = l.tipo
    join public.modelos m  on m.motor_id = mo.id and m.codigo = l.codigo;

  if v_uso is null or coalesce(cardinality(v_modelos), 0) <> 10 then
    raise exception 'No se encontraron los 10 modelos de transporte fluvial: %', v_modelos;
  end if;

  delete from public.modelo_usos where uso_id = v_uso and modelo_id <> all (v_modelos);

  insert into public.modelo_usos (modelo_id, uso_id, nivel)
  select x, v_uso, 'recomendado' from unnest(v_modelos) x
  on conflict (modelo_id, uso_id) do update set nivel = excluded.nivel;
end;
$lista$;

commit;

-- Para comprobar: los modelos de cada rubro
select u.nombre, u.activo, count(m.id) as modelos,
       string_agg(m.codigo, ', ' order by mo.tipo, mo.hp, m.codigo) as cuales
  from public.usos u
  left join public.modelo_usos mu on mu.uso_id = u.id and mu.nivel = 'recomendado'
  left join public.modelos m on m.id = mu.modelo_id
  left join public.motores mo on mo.id = m.motor_id
 group by u.id
 order by u.orden;