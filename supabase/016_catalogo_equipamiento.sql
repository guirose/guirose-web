-- 1. Fotos: se guarda la ruta dentro de Storage (motores/4t-115hp.webp), no la imagen.
-- El modelo puede tener una foto propia, sino la web usa la del motor.
alter table public.motores add column if not exists foto text
  check (foto ~ '^[a-z0-9/_.-]+\.(webp|jpg|jpeg|png)$' and char_length(foto) <= 200);
alter table public.modelos add column if not exists foto text
  check (foto ~ '^[a-z0-9/_.-]+\.(webp|jpg|jpeg|png)$' and char_length(foto) <= 200);

-- 2. Accesorios: cada producto una sola vez, aunque lo lleven muchos modelos
create table if not exists public.accesorios (
  id             bigint generated always as identity primary key,
  -- código de producto del ERP (primera columna del Excel); algunos aún no lo tienen
  erp_id         text unique
                 check (erp_id is null or (erp_id = upper(btrim(erp_id))
                        and char_length(erp_id) between 3 and 30)),
  -- texto del Excel o del ERP, tal cual ("HELICE (3X16X13) ALUMINIO")
  descripcion    text not null check (char_length(descripcion) between 3 and 200),
  -- nombre para la web ("Hélice de aluminio"); si falta, la web lo deduce como hoy
  nombre         text check (char_length(nombre) between 3 and 80),
  foto           text check (foto ~ '^[a-z0-9/_.-]+\.(webp|jpg|jpeg|png)$'
                             and char_length(foto) <= 200),
  activo         boolean not null default true,
  origen         text not null default 'manual' check (origen in ('manual', 'csv', 'erp')),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create unique index if not exists accesorios_sin_erp_idx
  on public.accesorios (descripcion) where erp_id is null;

-- 3. Equipamiento: que accesorios lleva cada modelo y cómo se ofrecen
create table if not exists public.modelo_accesorios (
  modelo_id    bigint not null references public.modelos (id) on delete cascade,
  accesorio_id bigint not null references public.accesorios (id) on delete restrict,
  categoria    text not null
               check (categoria in ('incluido', 'obligatorio', 'medida', 'opcional')),
  -- solo los de "medida" tienen grupo: el cliente elige una hèlice, un cable, etc
  grupo        text check (grupo in ('helice', 'cable', 'llave', 'extension')),
  -- vacío = la cantidad la elige el cliente (las extensiones de arnés)
  cantidad     smallint check (cantidad between 1 and 99),
  orden        smallint not null default 0,
  primary key (modelo_id, accesorio_id),
  check ((categoria = 'medida') = (grupo is not null)),
  check (cantidad is not null or categoria = 'medida')
);
create index if not exists modelo_accesorios_accesorio_idx
  on public.modelo_accesorios (accesorio_id);

drop trigger if exists accesorios_actualizado on public.accesorios;
create trigger accesorios_actualizado
  before update on public.accesorios
  for each row execute function public.tocar_actualizado_en();

-- 4. Historial: quien cambió qué y cuando, en todas las tablas del catálogo
create table if not exists public.catalogo_historial (
  id            bigint generated always as identity primary key,
  tabla         text not null,
  fila          text not null,
  accion        text not null check (accion in ('insert', 'update', 'delete')),
  cambios jsonb not null,
  usuario uuid  default auth.uid(),
  fecha         timestamptz not null default now()
);

create index if not exists catalogo_historial_fila_idx
  on public.catalogo_historial (tabla, fila);

-- Los argumentos del diaparador dicen qué columnas forman clave de la fila
create or replace function public.catalogo_registrar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes   jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_despues jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_fila    text;
  v_cambios jsonb;
begin
  select string_agg(coalesce(v_despues, v_antes) ->> c.nombre, '/' order by c.n)
    into v_fila
    from unnest(tg_argv) with ordinality as c (nombre, n);

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(d.key, jsonb_build_object('antes', v_antes -> d.key,
                                                      'despues', d.value))
      into v_cambios
      from jsonb_each(v_despues) d
     where d.key <> 'actualizado_en'
       and d.value is distinct from v_antes -> d.key;
    if v_cambios is null then
      return null;            -- no cambió nada que importe: no se anota
    end if;
  else
    v_cambios := coalesce(v_despues, v_antes);
  end if;

  insert into public.catalogo_historial (tabla, fila, accion, cambios)
  values (tg_table_name, v_fila, lower(tg_op), v_cambios);
  return null;
end;
$$;

drop trigger if exists historial on public.motores;
create trigger historial after insert or update or delete on public.motores
  for each row execute function public.catalogo_registrar('id');

drop trigger if exists historial on public.modelos;
create trigger historial after insert or update or delete on public.modelos
  for each row execute function public.catalogo_registrar('id');

drop trigger if exists historial on public.usos;
create trigger historial after insert or update or delete on public.usos
  for each row execute function public.catalogo_registrar('id');

drop trigger if exists historial on public.modelo_usos;
create trigger historial after insert or update or delete on public.modelo_usos
  for each row execute function public.catalogo_registrar('modelo_id', 'uso_id');

drop trigger if exists historial on public.accesorios;
create trigger historial after insert or update or delete on public.accesorios
  for each row execute function public.catalogo_registrar('id');

drop trigger if exists historial on public.modelo_accesorios;
create trigger historial after insert or update or delete on public.modelo_accesorios
  for each row execute function public.catalogo_registrar('modelo_id', 'accesorio_id');

-- 5. Seguridad RLS y permisos dados a mano
alter table public.accesorios         enable row level security;
alter table public.modelo_accesorios  enable row level security;
alter table public.catalogo_historial enable row level security;

revoke all on public.accesorios, public.modelo_accesorios, public.catalogo_historial
  from anon, authenticated;

-- el visitante ve la foto, pero no el código del ERP de los accesorios
grant select (foto) on public.motores, public.modelos to anon, authenticated;
grant select (id, descripcion, nombre, foto, activo)
  on public.accesorios to anon, authenticated;
grant select (modelo_id, accesorio_id, categoria, grupo, cantidad, orden)
  on public.modelo_accesorios to anon, authenticated;

-- el servidor lee y escribe, pero no borra, el historial solo se lee
grant select, insert, update on public.accesorios, public.modelo_accesorios to service_role;
grant select on public.catalogo_historial to service_role;

drop policy if exists "Ver accesorios activos" on public.accesorios;
create policy "Ver accesorios activos" on public.accesorios
  for select to anon, authenticated
  using (activo);

drop policy if exists "Ver equipamiento de modelos ofrecidos" on public.modelo_accesorios;
create policy "Ver equipamiento de modelos ofrecidos" on public.modelo_accesorios
  for select to anon, authenticated
  using (
    exists (select 1 from public.modelos mo
            where mo.id = modelo_id and mo.activo and mo.ofrecido)
    and exists (select 1 from public.accesorios a where a.id = accesorio_id and a.activo)
  );