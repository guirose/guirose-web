-- Tablas: motores (motor base), modelos (variante comprable), usos (rubros)
-- y modelo_usos (qué modelos se recomiendan para cada uso)

--1. Motor base: la potencia y lo que comparten todos sus modelos
create table if not exists public.motores (
  id             bigint generated always as identity primary key,
  tipo           text not null check (tipo in ('2-tiempos', '4-tiempos')),
  hp             smallint not null check (hp between 2 and 450),
  linea          text not null default 'SeaPro'
                 check (linea in ('SeaPro', 'FourStroke', 'TwoStroke')),
  descripcion    text not null check (char_length(descripcion) between 20 and 1000),
  -- datos de la ficha técnica, tal como se muestran en la web
  datos_tipo     text not null check (char_length(datos_tipo) <= 60),
  cilindros      text not null check (char_length(cilindros) <= 40),
  valvulas       text check (char_length(valvulas) <= 20),
  cilindrada     text not null check (char_length(cilindrada) <= 20),
  rango_rpm      text not null check (char_length(rango_rpm) <= 40),
  relacion       text not null check (char_length(relacion) <= 20),
  aceite         text check (char_length(aceite) <= 20),
  orden          smallint not null default 0,
  activo         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (tipo, hp, linea)
);

-- 2. modelo (variante): la combinación que el cliente cotiza
create table if not exists public.modelos (
  id                 bigint generated always as identity primary key,
  motor_id           bigint not null references public.motores (id) on delete restrict,
  arranque           text not null check(arranque in ('M', 'E')),
  cola               smallint not null check (cola in (15, 20, 25)),
  mando              text not null check (mando in ('popero', 'remoto')),
  elevacion          text not null check (elevacion in ('manual', 'gas', 'electrica')),
  -- el código comercial no se escribe lo pone el disparador de abajo
  codigo             text not null default '',
  -- codigo de producto del ERP
  erp_id             text unique
                     check (erp_id is null or (erp_id = upper(btrim(erp_id))
                            and char_length(erp_id) between 3 and 30)),
  peso_kg            numeric(5, 1) check (peso_kg > 0),
  peso_por_confirmar boolean not null default false,
  activo             boolean not null default true,
  ofrecido           boolean not null default false,
  disponibilidad     text not null default 'consultar'
                     check (disponibilidad in ('disponible', 'consultar', 'agotado')),
  origen             text not null default 'manual'
                     check (origen in ('manual', 'csv', 'erp')),
  orden              smallint not null default 0,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  -- no puede haber dos modelos con la misma configuración
  unique (motor_id, arranque, cola, mando, elevacion),
  -- el código comercial se repite entre 2T y 4T, pero no dentro de un motor
  unique (motor_id, codigo),
  -- un modelo archivado no se puede mostrar en la web
  check (activo or not ofrecido)
);

create index if not exists modelos_motor_idx on public.modelos (motor_id);

-- 3. Usos (rubros)
create table if not exists public.usos (
  id             smallint generated always as identity primary key,
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre         text not null unique check (char_length(nombre) between 3 and 60),
  orden          smallint not null default 0,
  activo         boolean not null default false,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- 4. Qué modelos van en cada uso (muchos a muchos)
create table if not exists public.modelo_usos (
  modelo_id bigint not null references public.modelos(id) on delete cascade,
  uso_id    smallint not null references public.usos (id) on delete cascade,
  nivel     text not null check (nivel in ('recomendado', 'posible')),
  primary key (modelo_id, uso_id)
);

create index if not exists modelo_usos_uso_idx on public.modelo_usos (uso_id);

-- 5. Código comercial: potencia + arranque + cola + mando + elevación
-- ejem: 115 + E + XL + remoto + PT = 115EXLPT
create or replace function public.armar_codigo_modelo(
  p_hp smallint, p_arranque text, p_cola smallint, p_mando text, p_elevacion text
) returns text
language sql
immutable
set search_path = ''
as $$
  select p_hp::text
    || p_arranque
    || case p_cola when 20 then 'L' when 25 then 'XL' else '' end
    || case p_mando when 'popero' then 'H' else '' end
    || case p_elevacion when 'gas' then 'GA' when 'electrica' then 'PT' else '' end;
$$;

-- 6. Antes de guardar un modelo: calcular el código y la fecha de cambio
create or replace function public.modelos_antes_de_guardar()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_hp smallint;
begin
  -- la configuración es la identidad del modelo: una vez creado, no cambia
  if tg_op = 'UPDATE'
     and (new.motor_id, new.arranque, new.cola, new.mando, new.elevacion)
         is distinct from (old.motor_id, old.arranque, old.cola, old.mando, old.elevacion) then
    raise exception 'La configuración de un modelo no se cambia: archívalo y crea uno nuevo';
  end if;
  select m.hp into v_hp from public.motores m where m.id = new.motor_id;
  new.codigo := public.armar_codigo_modelo(v_hp, new.arranque, new.cola, new.mando, new.elevacion);
  new.actualizado_en := now();
  return new;
end;
$$;

drop trigger if exists modelos_antes_de_guardar on public.modelos;
create trigger modelos_antes_de_guardar
  before insert or update on public.modelos
  for each row execute function public.modelos_antes_de_guardar();

-- 7. Fecha de cambio en motores y usos; la potencia de un motor con modelos no cambia
create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'motores' and new.hp <> old.hp
     and exists (select 1 from public.modelos where motor_id = old.id) then
    raise exception 'No se puede cambiar la potencia de un motor que ya tiene modelos';
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

drop trigger if exists motores_actualizado on public.motores;
create trigger motores_actualizado
  before update on public.motores
  for each row execute function public.tocar_actualizado_en();

drop trigger if exists usos_actualizado on public.usos;
create trigger usos_actualizado
  before update on public.usos
  for each row execute function public.tocar_actualizado_en();

-- 8. Seguridad RLS y permisos dados a mano
alter table public.motores enable row level security;
alter table public.modelos enable row level security;
alter table public.usos enable row level security;
alter table public.modelo_usos enable row level security;

revoke all on public.motores, public.modelos, public.usos, public.modelo_usos
  from anon, authenticated;

-- el visitante solo lee columnas públicas
grant select (id, tipo, hp, linea, descripcion, datos_tipo, cilindros, valvulas,
              cilindrada, rango_rpm, relacion, aceite, orden, activo)
  on public.motores to anon, authenticated;
grant select (id, motor_id, codigo, arranque, cola, mando, elevacion, peso_kg,
              disponibilidad, orden, activo, ofrecido)
  on public.modelos to anon, authenticated;
grant select (id, slug, nombre, orden, activo) on public.usos to anon, authenticated;
grant select (modelo_id, uso_id, nivel) on public.modelo_usos to anon, authenticated;

-- el servidor lee y escribe no borra
grant select, insert, update on public.motores, public.modelos, public.usos,
  public.modelo_usos to service_role;

drop policy if exists "Ver motores activos" on public.motores;
create policy "Ver motores activos" on public.motores
  for select to anon, authenticated
  using (activo);

drop policy if exists "Ver modelos ofrecidos" on public.modelos;
create policy "Ver modelos ofrecidos" on public.modelos
  for select to anon, authenticated
  using (activo and ofrecido);

drop policy if exists "Ver usos activos" on public.usos;
create policy "Ver usos activos" on public.usos
  for select to anon, authenticated
  using (activo);

drop policy if exists "Ver usos de modelos ofrecidos" on public.modelo_usos;
create policy "Ver usos de modelos ofrecidos" on public.modelo_usos
  for select to anon, authenticated
  using (
    exists (select 1 from public.modelos mo
            where mo.id = modelo_id and mo.activo and mo.ofrecido)
    and exists (select 1 from public.usos u where u.id = uso_id and u.activo)
  );

-- 9. Los cuatro usos (solo pesca artesanal por ahora)
insert into public.usos (slug, nombre, orden, activo) values
  ('pesca-artesanal', 'Pesca artesanal', 10, true),
  ('recreativo', 'Recreativo', 20, false),
  ('transporte-fluvial', 'Transporte fluvial', 30, false),
  ('turismo', 'Turismo', 40, false)
on conflict (slug) do nothing;