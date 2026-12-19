-- 1. Kits y servicios
create table if not exists public.kits (
  id             bigint generated always as identity primary key,
  codigo         text not null unique check (codigo ~ '^[A-Z0-9-]{3,30}$'),
  nombre         text not null check (char_length(nombre) between 3 and 80),
  tipo           text not null check (tipo in ('kit', 'servicio')),
  tipo_motor     text check (tipo_motor in ('2-tiempos', '4-tiempos')),  -- vacío = todos
  hp             smallint check (hp > 0),                                 -- vacío = todas las potencias
  precio         numeric(12, 2) check (precio > 0),                       -- solo servicios
  activo         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check (tipo = 'servicio' or precio is null)
);

-- 2. Piezas de un kit (el valor del kit es la suma de cantidad por precio unitario)
create table if not exists public.kit_piezas (
  id              bigint generated always as identity primary key,
  kit_id          bigint not null references public.kits (id) on delete cascade,
  orden           smallint not null default 0,
  erp_id          text not null check (char_length(erp_id) between 3 and 30),
  descripcion     text not null check (char_length(descripcion) between 3 and 120),
  cantidad        smallint not null check (cantidad between 1 and 99),
  precio_unitario numeric(12, 2) check (precio_unitario > 0)
);
create index if not exists kit_piezas_kit_idx on public.kit_piezas (kit_id);

-- 3. Cortesías dadas en cada cotización (guardan una copia: si luego cambia un precio, no cambian)
create table if not exists public.cotizaciones_cortesias (
  id            bigint generated always as identity primary key,
  cotizacion_id uuid not null references public.cotizaciones (id) on delete cascade,
  kit_id        bigint references public.kits (id) on delete set null,
  codigo        text not null,
  nombre        text not null,
  tipo          text not null,
  valor         numeric(12, 2) not null check (valor > 0),
  detalle       jsonb not null default '[]'::jsonb,
  agregada_por  uuid references auth.users (id) on delete set null,
  agregada_en   timestamptz not null default now(),
  quitada_por   uuid references auth.users (id) on delete set null,
  quitada_en    timestamptz
);
create unique index if not exists cortesias_una_por_codigo
  on public.cotizaciones_cortesias (cotizacion_id, codigo) where quitada_en is null;

alter table public.kits                   enable row level security;
alter table public.kit_piezas             enable row level security;
alter table public.cotizaciones_cortesias enable row level security;
revoke all on public.kits, public.kit_piezas, public.cotizaciones_cortesias from public, anon, authenticated;

-- 4. Valor de un kit: suma de sus piezas (o el precio del servicio). Vacío si falta algún precio
create or replace function public.valor_kit(p_kit bigint)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select case k.tipo
           when 'servicio' then k.precio
           else (select case when count(*) = 0 or bool_or(p.precio_unitario is null) then null
                             else sum(p.cantidad * p.precio_unitario) end
                   from public.kit_piezas p where p.kit_id = k.id)
         end
    from public.kits k
   where k.id = p_kit;
$$;
revoke execute on function public.valor_kit(bigint) from public, anon, authenticated;

-- 5. Lista de kits y servicios
create or replace function public.kits_panel()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver los kits' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(x order by x.tipo, x.nombre), '[]'::jsonb)
      from (
        select k.id, k.codigo, k.nombre, k.tipo, k.tipo_motor, k.hp, k.activo,
               public.valor_kit(k.id) as valor,
               (select count(*) from public.kit_piezas p where p.kit_id = k.id) as piezas,
               k.actualizado_en
          from public.kits k
      ) x);
end;
$$;

-- 6. Un kit con sus piezas
create or replace function public.kit_panel(p_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  k public.kits%rowtype;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver los kits' using errcode = '42501';
  end if;
  select * into k from public.kits x where x.id = p_id;
  if not found then
    raise exception 'Ese kit o servicio no existe.';
  end if;
  return jsonb_build_object(
    'id', k.id, 'codigo', k.codigo, 'nombre', k.nombre, 'tipo', k.tipo,
    'tipo_motor', k.tipo_motor, 'hp', k.hp, 'precio', k.precio, 'activo', k.activo,
    'actualizado_en', k.actualizado_en,
    'piezas', (select coalesce(jsonb_agg(jsonb_build_object(
                 'erp_id', p.erp_id, 'descripcion', p.descripcion,
                 'cantidad', p.cantidad, 'precio_unitario', p.precio_unitario)
               order by p.orden, p.id), '[]'::jsonb)
                 from public.kit_piezas p where p.kit_id = k.id));
end;
$$;

-- 7. Crear o editar un kit
create or replace function public.guardar_kit(p_id bigint, p_datos jsonb, p_actualizado_en timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id     bigint;
  v_actual timestamptz;
  v_tipo   text := p_datos ->> 'tipo';
  e        jsonb;
  i        smallint := 0;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede cambiar los kits' using errcode = '42501';
  end if;
  if v_tipo not in ('kit', 'servicio') then
    raise exception 'Elige si es un kit o un servicio.';
  end if;

  if p_id is null then
    insert into public.kits (codigo, nombre, tipo, tipo_motor, hp, precio, activo)
    values (upper(trim(p_datos ->> 'codigo')), trim(p_datos ->> 'nombre'), v_tipo,
            nullif(p_datos ->> 'tipo_motor', ''), nullif(p_datos ->> 'hp', '')::smallint,
            case when v_tipo = 'servicio' then nullif(p_datos ->> 'precio', '')::numeric end,
            coalesce((p_datos ->> 'activo')::boolean, true))
    returning id into v_id;
  else
    select k.actualizado_en into v_actual from public.kits k where k.id = p_id for update;
    if not found then
      raise exception 'Ese kit o servicio no existe.';
    end if;
    if p_actualizado_en is not null and v_actual is distinct from p_actualizado_en then
      raise exception 'Otra persona cambió este kit mientras lo editabas. Recarga la pantalla y vuelve a intentarlo.';
    end if;
    update public.kits k
       set codigo = upper(trim(p_datos ->> 'codigo')),
           nombre = trim(p_datos ->> 'nombre'),
           tipo = v_tipo,
           tipo_motor = nullif(p_datos ->> 'tipo_motor', ''),
           hp = nullif(p_datos ->> 'hp', '')::smallint,
           precio = case when v_tipo = 'servicio' then nullif(p_datos ->> 'precio', '')::numeric end,
           activo = coalesce((p_datos ->> 'activo')::boolean, true),
           actualizado_en = now()
     where k.id = p_id;
    v_id := p_id;
    delete from public.kit_piezas p where p.kit_id = v_id;
  end if;

  if v_tipo = 'kit' then
    for e in select * from jsonb_array_elements(coalesce(p_datos -> 'piezas', '[]'::jsonb)) loop
      i := i + 1;
      insert into public.kit_piezas (kit_id, orden, erp_id, descripcion, cantidad, precio_unitario)
      values (v_id, i, trim(e ->> 'erp_id'), trim(e ->> 'descripcion'),
              (e ->> 'cantidad')::smallint, nullif(e ->> 'precio_unitario', '')::numeric);
    end loop;
  end if;

  return jsonb_build_object('id', v_id,
    'actualizado_en', (select k.actualizado_en from public.kits k where k.id = v_id));
exception
  when unique_violation then
    raise exception 'Ya existe un kit o servicio con ese código.';
end;
$$;

-- 8. Las cortesías de una cotización: tope, lo usado, lo agregado y lo que se puede ofrecer
create or replace function public.cortesias_panel(p_cotizacion uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c        record;
  v_hp     smallint;
  v_total  numeric;
  v_tope   numeric;
  v_usado  numeric;
  v_motivo text;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver las cortesías' using errcode = '42501';
  end if;
  select q.id, q.tipo_motor, q.modelo, q.precios into c
    from public.cotizaciones q where q.id = p_cotizacion;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  select mo.hp into v_hp
    from public.modelos m join public.motores mo on mo.id = m.motor_id
   where m.codigo = c.modelo;

  if c.precios is null or c.precios ? 'error' or (c.precios ->> 'total') is null then
    v_motivo := 'Esta cotización no tiene precios: no hay total para calcular el tope.';
  elsif coalesce((c.precios ->> 'parcial')::boolean, false) then
    v_motivo := 'Esta cotización es parcial (tiene líneas con precio a confirmar). Las cortesías se pueden agregar cuando el total esté completo.';
  else
    v_total := (c.precios ->> 'total')::numeric;
    v_tope  := floor(v_total * 1.5) / 100;
  end if;

  select coalesce(sum(x.valor), 0) into v_usado
    from public.cotizaciones_cortesias x
   where x.cotizacion_id = p_cotizacion and x.quitada_en is null;

  return jsonb_build_object(
    'total', v_total,
    'tope', v_tope,
    'usado', v_usado,
    'disponible', case when v_tope is null then null else v_tope - v_usado end,
    'motivo', v_motivo,
    'agregadas', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', x.id, 'codigo', x.codigo, 'nombre', x.nombre, 'tipo', x.tipo,
               'valor', x.valor, 'detalle', x.detalle, 'agregada_en', x.agregada_en,
               'agregada_por', e.nombre) order by x.id), '[]'::jsonb)
        from public.cotizaciones_cortesias x
        left join public.equipo e on e.user_id = x.agregada_por
       where x.cotizacion_id = p_cotizacion and x.quitada_en is null),
    'ofrecibles', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', k.id, 'codigo', k.codigo, 'nombre', k.nombre, 'tipo', k.tipo,
               'valor', k.valor,
               'cabe', coalesce(k.valor is not null and v_tope is not null
                                and k.valor <= v_tope - v_usado, false))
             order by k.tipo, k.nombre), '[]'::jsonb)
        from (
          select kk.id, kk.codigo, kk.nombre, kk.tipo, public.valor_kit(kk.id) as valor
            from public.kits kk
           where kk.activo
             and (kk.tipo_motor is null or kk.tipo_motor = c.tipo_motor)
             and (kk.hp is null or kk.hp = v_hp)
             and not exists (select 1 from public.cotizaciones_cortesias x
                              where x.cotizacion_id = p_cotizacion
                                and x.codigo = kk.codigo and x.quitada_en is null)
        ) k));
end;
$$;

-- 9. Agregar una cortesía. La base vuelve a revisar todo, no solo la pantalla
create or replace function public.agregar_cortesia(p_cotizacion uuid, p_kit bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c       record;
  k       public.kits%rowtype;
  v_hp    smallint;
  v_valor numeric;
  v_tope  numeric;
  v_usado numeric;
  v_id    bigint;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede agregar cortesías' using errcode = '42501';
  end if;
  -- se bloquea la cotización para que dos personas no pasen el tope a la vez
  select q.id, q.tipo_motor, q.modelo, q.precios into c
    from public.cotizaciones q where q.id = p_cotizacion for update;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  select * into k from public.kits x where x.id = p_kit;
  if not found then
    raise exception 'Ese kit o servicio no existe.';
  end if;
  if not k.activo then
    raise exception 'Ese kit o servicio no está activo.';
  end if;
  select mo.hp into v_hp
    from public.modelos m join public.motores mo on mo.id = m.motor_id
   where m.codigo = c.modelo;
  if (k.tipo_motor is not null and k.tipo_motor <> c.tipo_motor)
     or (k.hp is not null and k.hp is distinct from v_hp) then
    raise exception 'Ese kit o servicio no aplica al motor de esta cotización.';
  end if;
  if c.precios is null or c.precios ? 'error' or (c.precios ->> 'total') is null
     or coalesce((c.precios ->> 'parcial')::boolean, false) then
    raise exception 'Esta cotización no tiene un total completo: no se pueden agregar cortesías.';
  end if;
  v_tope := floor((c.precios ->> 'total')::numeric * 1.5) / 100;
  v_valor := public.valor_kit(p_kit);
  if v_valor is null then
    raise exception 'A este kit o servicio le falta el precio: escríbelo antes de ofrecerlo.';
  end if;
  if exists (select 1 from public.cotizaciones_cortesias x
              where x.cotizacion_id = p_cotizacion and x.codigo = k.codigo and x.quitada_en is null) then
    raise exception 'Esa cortesía ya está agregada.';
  end if;
  select coalesce(sum(x.valor), 0) into v_usado
    from public.cotizaciones_cortesias x
   where x.cotizacion_id = p_cotizacion and x.quitada_en is null;
  if v_usado + v_valor > v_tope then
    raise exception 'Con esto las cortesías sumarían S/ % y el tope es S/ %.',
      to_char(v_usado + v_valor, 'FM999G999G990D00'), to_char(v_tope, 'FM999G999G990D00');
  end if;

  insert into public.cotizaciones_cortesias
    (cotizacion_id, kit_id, codigo, nombre, tipo, valor, detalle, agregada_por)
  values (p_cotizacion, k.id, k.codigo, k.nombre, k.tipo, v_valor,
          (select coalesce(jsonb_agg(jsonb_build_object(
                    'erp_id', p.erp_id, 'descripcion', p.descripcion,
                    'cantidad', p.cantidad, 'precio_unitario', p.precio_unitario)
                  order by p.orden, p.id), '[]'::jsonb)
             from public.kit_piezas p where p.kit_id = k.id),
          auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'valor', v_valor);
end;
$$;

-- 10. Quitar una cortesía (queda anotado quién y cuándo)
create or replace function public.quitar_cortesia(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede quitar cortesías' using errcode = '42501';
  end if;
  update public.cotizaciones_cortesias x
     set quitada_en = now(), quitada_por = auth.uid()
   where x.id = p_id and x.quitada_en is null;
  if not found then
    raise exception 'Esa cortesía no existe o ya se quitó.';
  end if;
end;
$$;

-- 11. Permisos
revoke execute on function public.kits_panel()                               from public, anon;
revoke execute on function public.kit_panel(bigint)                          from public, anon;
revoke execute on function public.guardar_kit(bigint, jsonb, timestamptz)    from public, anon;
revoke execute on function public.cortesias_panel(uuid)                      from public, anon;
revoke execute on function public.agregar_cortesia(uuid, bigint)             from public, anon;
revoke execute on function public.quitar_cortesia(bigint)                    from public, anon;
grant execute on function public.kits_panel()                                to authenticated;
grant execute on function public.kit_panel(bigint)                           to authenticated;
grant execute on function public.guardar_kit(bigint, jsonb, timestamptz)     to authenticated;
grant execute on function public.cortesias_panel(uuid)                       to authenticated;
grant execute on function public.agregar_cortesia(uuid, bigint)              to authenticated;
grant execute on function public.quitar_cortesia(bigint)                     to authenticated;

-- 12. Datos de partida sin precios
insert into public.kits (codigo, nombre, tipo, tipo_motor, hp, activo)
values ('GUISERV00003', 'Kit promocional 60 HP', 'kit', '4-tiempos', 60, false)
on conflict (codigo) do nothing;

insert into public.kit_piezas (kit_id, orden, erp_id, descripcion, cantidad)
select k.id, v.orden, v.erp_id, v.descripcion, v.cantidad
  from public.kits k
  cross join (values
    (1, '8M0078629', 'Aceite de motor SAE 25W-40 semisintético (946 mL)', 3),
    (2, '8M0222063', 'Aceite de transmisión SAE 90 (946 mL)', 1),
    (3, '8M0162829', 'Filtro de aceite (60, 75 y 115 HP)', 2),
    (4, '8M0204693', 'Sello de drenaje de aceite de cola', 4)
  ) as v (orden, erp_id, descripcion, cantidad)
 where k.codigo = 'GUISERV00003'
   and not exists (select 1 from public.kit_piezas p where p.kit_id = k.id);

insert into public.kits (codigo, nombre, tipo, activo)
values ('ENVIO', 'Servicio de envío', 'servicio', false)
on conflict (codigo) do nothing;