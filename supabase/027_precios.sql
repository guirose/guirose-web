-- 1. Ajustes generales
create table if not exists public.ajustes (
  clave          text primary key,
  valor          jsonb not null,
  actualizado_en timestamptz not null default now()
);
alter table public.ajustes enable row level security;
revoke all on public.ajustes from anon, authenticated;

insert into public.ajustes (clave, valor) values
  ('precios_visibles', 'false'::jsonb),  -- apagado porque los clientes no reciben precios
  ('dias_validez', '7'::jsonb)
on conflict (clave) do nothing;

-- 2. Cada carga de precios
create table if not exists public.precios_lotes (
  id           bigint generated always as identity primary key,
  origen       text not null check (origen in ('prueba', 'manual', 'excel', 'erp')),
  archivo      text,
  creado_en    timestamptz not null default now(),
  creado_por   uuid,
  guardados    integer not null default 0,
  deshecho_en  timestamptz,
  deshecho_por uuid
);

-- 3. Precio vigente de cada motor o accesorio
create table if not exists public.precios (
  id             bigint generated always as identity primary key,
  modelo_id      bigint unique references public.modelos (id) on delete cascade,
  accesorio_id   bigint unique references public.accesorios (id) on delete cascade,
  precio         numeric(12, 2) not null check (precio > 0),
  stock          integer check (stock >= 0),
  origen         text not null check (origen in ('prueba', 'manual', 'excel', 'erp')),
  lote_id        bigint references public.precios_lotes (id),
  actualizado_en timestamptz not null default now(),
  constraint precios_un_producto check (num_nonnulls(modelo_id, accesorio_id) = 1)
);

-- 4. Lo que cambió en cada carga
create table if not exists public.precios_historial (
  id             bigint generated always as identity primary key,
  lote_id        bigint not null references public.precios_lotes (id) on delete cascade,
  modelo_id      bigint,
  accesorio_id   bigint,
  existia        boolean not null,
  precio_antes   numeric(12, 2),
  stock_antes    integer,
  origen_antes   text,
  lote_antes     bigint,
  precio_despues numeric(12, 2) not null,
  stock_despues  integer
);
create index if not exists precios_historial_lote on public.precios_historial (lote_id);

alter table public.precios_lotes enable row level security;
alter table public.precios enable row level security;
alter table public.precios_historial enable row level security;
revoke all on public.precios_lotes, public.precios, public.precios_historial
  from anon, authenticated;

-- 5. La foto de precios de cada cotización
alter table public.cotizaciones add column if not exists precios jsonb;

-- 6. Ayudantes
create or replace function public.clave_accesorio(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(
    lower(translate(p_texto, 'ÁÉÍÓÚÜÑÀÈÌÒÙÇáéíóúüñàèìòùç', 'AEIOUUNAEIOUCaeiouunaeiouc')),
    '[^a-z0-9]+', '-', 'g'));
$$;

-- Nombre legible de una línea
create or replace function public.texto_accesorio(
  p_nombre text, p_descripcion text, p_marca text, p_variante text, p_pies numeric)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := coalesce(p_nombre, p_descripcion);
begin
  if p_marca is not null and position(lower(p_marca) in lower(v)) = 0 then
    v := v || ' ' || p_marca;
  end if;
  if p_variante is not null and position(lower(p_variante) in lower(v)) = 0 then
    if p_variante ~* '^(con|sin) ' then
      v := v || ' (' || lower(p_variante) || ')';
    else
      v := v || ' ' || p_variante;
    end if;
  end if;
  if p_pies is not null then
    v := v || ', ' || trim_scale(p_pies)::text || ' pies';
  end if;
  return v;
end;
$$;

revoke execute on function public.clave_accesorio(text) from public, anon, authenticated;
revoke execute on function public.texto_accesorio(text, text, text, text, numeric)
  from public, anon, authenticated;

-- 7. Calcula los precios de una cotización a partir de lo que eligió el cliente
-- Reglas de "No estoy seguro":
--   caso 1: todas las medidas del grupo cuestan igual -> suma, medida_por_confirmar
--   caso 2: las medidas cuestan distinto (cables, arnés, extensiones) -> a_confirmar, no suma
--   caso 3: el producto no tiene precio cargado -> sin_precio, no suma
create or replace function public.calcular_precios(p_tipo text, p_modelo text, p_seleccion jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_modelo     record;
  r            record;
  g            record;
  v_lineas     jsonb := '[]'::jsonb;
  v_medidas    jsonb := coalesce(p_seleccion -> 'medidas', '{}'::jsonb);
  v_ext        jsonb := coalesce(p_seleccion -> 'extensiones', '{}'::jsonb);
  v_agregados  jsonb := coalesce(p_seleccion -> 'agregados', '[]'::jsonb);
  v_ext_no_se  boolean := coalesce(p_seleccion ->> 'extConsultar', 'false') = 'true';
  v_cant       integer;
  v_motor      numeric;
  v_equipo     numeric := 0;
  v_pend       integer := 0;
  v_orden      constant jsonb :=
    '{"motor":0,"control":1,"electrico":2,"alimentacion":3,"otros":4,"incluido":5}';
begin
  if jsonb_typeof(v_medidas) <> 'object' then v_medidas := '{}'; end if;
  if jsonb_typeof(v_ext) <> 'object' then v_ext := '{}'; end if;
  if jsonb_typeof(v_agregados) <> 'array' then v_agregados := '[]'; end if;

  select m.id, m.codigo, m.erp_id, mo.hp, mo.linea, p.precio
    into v_modelo
    from public.modelos m
    join public.motores mo on mo.id = m.motor_id
    left join public.precios p on p.modelo_id = m.id
   where m.codigo = p_modelo and mo.tipo = p_tipo
   limit 1;
  if not found then
    return null;
  end if;

  -- el motor
  v_motor := v_modelo.precio;
  if v_motor is null then v_pend := v_pend + 1; end if;
  v_lineas := v_lineas || jsonb_build_object(
    'seccion', 'motor',
    'erp_id', v_modelo.erp_id,
    'nombre', 'Mercury ' || case when v_modelo.linea = 'SeaPro' then 'SeaPro ' else '' end
              || v_modelo.hp || ' HP ' || v_modelo.codigo,
    'cantidad', 1,
    'precio', v_motor,
    'importe', v_motor,
    'estado', case when v_motor is null then 'sin_precio' else 'ok' end,
    'o2', 0, 'o3', 0);

  -- lo incluido, lo obligatorio y lo que el cliente eligió
  for r in
    select a.erp_id, ma.categoria, ma.grupo, coalesce(ma.cantidad, 1) as cant, ma.orden,
           public.texto_accesorio(a.nombre, a.descripcion, a.marca, a.variante, a.pies) as texto,
           coalesce(f.sistema, 'otros') as seccion, coalesce(f.orden, 100) as forden,
           public.clave_accesorio(a.descripcion) as clave,
           p.precio
      from public.modelo_accesorios ma
      join public.accesorios a on a.id = ma.accesorio_id and a.activo
      left join public.familias f on f.familia = a.familia
      left join public.precios p on p.accesorio_id = a.id
     where ma.modelo_id = v_modelo.id
  loop
    v_cant := null;
    if r.categoria = 'incluido' then
      v_lineas := v_lineas || jsonb_build_object(
        'seccion', 'incluido', 'erp_id', r.erp_id, 'nombre', r.texto,
        'cantidad', r.cant, 'precio', null, 'importe', null, 'estado', 'incluido',
        'o2', r.forden, 'o3', r.orden);
      continue;
    elsif r.categoria = 'obligatorio' or (r.categoria = 'opcional' and v_agregados ? r.clave) then
      v_cant := r.cant;
    elsif r.categoria = 'medida' and r.grupo = 'extension' then
      if not v_ext_no_se and jsonb_typeof(v_ext -> r.clave) = 'number' then
        v_cant := least(greatest(floor((v_ext ->> r.clave)::numeric), 0), 99)::integer;
        if v_cant = 0 then v_cant := null; end if;
      end if;
    elsif r.categoria = 'medida' and v_medidas ->> r.grupo = r.clave then
      v_cant := r.cant;
    end if;

    if v_cant is not null then
      if r.precio is null then v_pend := v_pend + 1; end if;
      v_lineas := v_lineas || jsonb_build_object(
        'seccion', r.seccion, 'erp_id', r.erp_id, 'nombre', r.texto,
        'cantidad', v_cant, 'precio', r.precio, 'importe', r.precio * v_cant,
        'estado', case when r.precio is null then 'sin_precio' else 'ok' end,
        'o2', r.forden, 'o3', r.orden);
    end if;
  end loop;

  -- los grupos donde el cliente marcó "No estoy seguro"
  for g in
    select ma.grupo,
           min(ma.orden) as orden,
           max(coalesce(ma.cantidad, 1)) as cant,
           (array_agg(coalesce(a.nombre, a.descripcion) order by ma.orden))[1] as texto,
           (array_agg(coalesce(f.sistema, 'otros') order by ma.orden))[1] as seccion,
           (array_agg(coalesce(f.orden, 100) order by ma.orden))[1] as forden,
           count(*) as n, count(p.precio) as con_precio,
           min(p.precio) as pmin, max(p.precio) as pmax
      from public.modelo_accesorios ma
      join public.accesorios a on a.id = ma.accesorio_id and a.activo
      left join public.familias f on f.familia = a.familia
      left join public.precios p on p.accesorio_id = a.id
     where ma.modelo_id = v_modelo.id
       and ma.categoria = 'medida'
       and ((ma.grupo <> 'extension' and v_medidas ->> ma.grupo = 'consultar')
         or (ma.grupo = 'extension' and v_ext_no_se))
     group by ma.grupo
  loop
    if g.grupo <> 'extension' and g.con_precio = g.n and g.pmin = g.pmax then
      v_lineas := v_lineas || jsonb_build_object(
        'seccion', g.seccion, 'erp_id', null, 'nombre', g.texto || ' (medida por confirmar)',
        'cantidad', g.cant, 'precio', g.pmin, 'importe', g.pmin * g.cant,
        'estado', 'medida_por_confirmar', 'o2', g.forden, 'o3', g.orden);
    else
      v_pend := v_pend + 1;
      v_lineas := v_lineas || jsonb_build_object(
        'seccion', g.seccion, 'erp_id', null,
        'nombre', g.texto || case when g.grupo = 'extension'
                                  then ' (largo y cantidad por confirmar)'
                                  else ' (medida por confirmar)' end,
        'cantidad', case when g.grupo = 'extension' then null else g.cant end,
        'precio', null, 'importe', null,
        'estado', 'a_confirmar', 'o2', g.forden, 'o3', g.orden);
    end if;
  end loop;

  select coalesce(sum((l ->> 'importe')::numeric), 0)
    into v_equipo
    from jsonb_array_elements(v_lineas) l
   where l ->> 'seccion' <> 'motor'
     and l ->> 'estado' in ('ok', 'medida_por_confirmar');

  return jsonb_build_object(
    'version', 1,
    'moneda', 'PEN',
    'con_igv', true,
    'precios_al', (select max(p.actualizado_en) from public.precios p),
    'motor', v_motor,
    'equipamiento', v_equipo,
    'total', coalesce(v_motor, 0) + v_equipo,
    'pendientes', v_pend,
    'parcial', v_pend > 0,
    'lineas', (
      select coalesce(jsonb_agg(l - 'o2' - 'o3'
               order by (v_orden ->> (l ->> 'seccion'))::int,
                        (l ->> 'o2')::int, (l ->> 'o3')::int), '[]'::jsonb)
        from jsonb_array_elements(v_lineas) l));
end;
$$;

revoke execute on function public.calcular_precios(text, text, jsonb)
  from public, anon, authenticated;

-- 8. Al guardar una cotización se le pone la foto de precios.
-- Si el cálculo falla, la cotización se guarda igual.
create or replace function public.cotizacion_poner_precios()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    new.precios := public.calcular_precios(new.tipo_motor, new.modelo, new.seleccion);
  exception when others then
    new.precios := jsonb_build_object('error', left(sqlerrm, 200));
  end;
  return new;
end;
$$;

revoke execute on function public.cotizacion_poner_precios() from public, anon, authenticated;

drop trigger if exists poner_precios on public.cotizaciones;
create trigger poner_precios
  before insert on public.cotizaciones
  for each row execute function public.cotizacion_poner_precios();

-- 9. Lo que necesita el PDF del cliente
-- Con el interruptor apagado solo el equipo del panel recibe precios y no los clientes
create or replace function public.cotizacion_pdf(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c         record;
  v_equipo  boolean := public.es_equipo();
  v_visible boolean;
  v_dias    integer;
begin
  select q.id, q.creada_en, q.nombre, q.apellidos, q.ciudad_puerto, q.cotiza_como_empresa,
         q.empresa_razon_social, q.tipo_motor, q.modelo, q.precios
    into c
    from public.cotizaciones q
   where q.id = p_id;
  if not found then
    return null;
  end if;
  -- un cliente solo puede pedirla en las 24 horas siguientes
  if not v_equipo and c.creada_en < now() - interval '24 hours' then
    return null;
  end if;

  select coalesce((select a.valor = 'true'::jsonb from public.ajustes a
                    where a.clave = 'precios_visibles'), false)
    into v_visible;
  if not (v_visible or v_equipo) then
    return jsonb_build_object('visible', false);
  end if;

  select coalesce((select (a.valor #>> '{}')::integer from public.ajustes a
                    where a.clave = 'dias_validez'), 7)
    into v_dias;

  return jsonb_build_object(
    'visible', true,
    'prueba', not v_visible,
    'codigo', 'GR-' || upper(left(c.id::text, 6)),
    'creada_en', c.creada_en,
    'valida_hasta', c.creada_en + make_interval(days => v_dias),
    'cliente', trim(c.nombre || ' ' || coalesce(c.apellidos, '')),
    'ciudad', c.ciudad_puerto,
    'empresa', case when c.cotiza_como_empresa then c.empresa_razon_social end,
    'tipo_motor', c.tipo_motor,
    'modelo', c.modelo,
    'precios', case
      when c.precios is null or c.precios ? 'error' then null
      else jsonb_set(c.precios, '{lineas}', (
        select coalesce(jsonb_agg(l - 'erp_id'), '[]'::jsonb)
          from jsonb_array_elements(c.precios -> 'lineas') l))
    end);
end;
$$;

revoke execute on function public.cotizacion_pdf(uuid) from public;
grant execute on function public.cotizacion_pdf(uuid) to anon, authenticated;

-- 10. ¿Quién puede cargar precios? El equipo del panel, la clave de servicio API ERP o una conexión directa como el SQL Editor.
create or replace function public.puede_cargar_precios()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.es_equipo()
      or coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or coalesce(current_setting('request.jwt.claims', true), '') = '';
$$;

revoke execute on function public.puede_cargar_precios() from public, anon, authenticated;

-- 11. Guarda precios y stock en lote. La usan el panel (a mano), el Excel y el ERP
create or replace function public.guardar_precios(
  p_filas jsonb, p_origen text default 'manual', p_archivo text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  f          jsonb;
  v_lote     bigint;
  v_mod      bigint;
  v_acc      bigint;
  v_erp      text;
  v_precio   numeric;
  v_stock    integer;
  v_nuevo_p  numeric;
  v_nuevo_s  integer;
  v_actual   public.precios%rowtype;
  v_guardados integer := 0;
  v_igual    integer := 0;
  v_no       integer := 0;
  v_ign      integer := 0;
  v_codigos  text[] := '{}';
begin
  if not public.puede_cargar_precios() then
    raise exception 'Solo el equipo del panel puede cargar precios' using errcode = '42501';
  end if;
  if p_origen is null or p_origen not in ('prueba', 'manual', 'excel', 'erp') then
    raise exception 'Origen de precios no válido: %', p_origen;
  end if;
  if jsonb_typeof(p_filas) is distinct from 'array' then
    raise exception 'Las filas de precios deben venir en una lista';
  end if;
  if jsonb_array_length(p_filas) > 5000 then
    raise exception 'Demasiadas filas en una sola carga (máximo 5000).';
  end if;

  insert into public.precios_lotes (origen, archivo, creado_por)
  values (p_origen, left(p_archivo, 200), auth.uid())
  returning id into v_lote;

  for f in select value from jsonb_array_elements(p_filas)
  loop
    v_mod := null; v_acc := null; v_erp := null;

    -- ¿de qué producto es la fila?
    if jsonb_typeof(f -> 'modelo_id') = 'number' then
      select m.id into v_mod from public.modelos m where m.id = (f ->> 'modelo_id')::bigint;
    elsif jsonb_typeof(f -> 'accesorio_id') = 'number' then
      select a.id into v_acc from public.accesorios a where a.id = (f ->> 'accesorio_id')::bigint;
    else
      v_erp := nullif(trim(f ->> 'erp_id'), '');
      if v_erp is not null then
        select m.id into v_mod from public.modelos m where m.erp_id = v_erp limit 1;
        if v_mod is null then
          select a.id into v_acc from public.accesorios a where a.erp_id = v_erp limit 1;
        end if;
      end if;
    end if;

    if v_mod is null and v_acc is null then
      v_no := v_no + 1;
      if v_erp is not null and cardinality(v_codigos) < 50 then
        v_codigos := v_codigos || v_erp;
      end if;
      continue;
    end if;

    v_precio := null;
    if jsonb_typeof(f -> 'precio') = 'number' then
      v_precio := round((f ->> 'precio')::numeric, 2);
    elsif jsonb_typeof(f -> 'precio') = 'string' and trim(f ->> 'precio') ~ '^\d+(\.\d{1,2})?$' then
      v_precio := trim(f ->> 'precio')::numeric;
    end if;
    if v_precio is not null and (v_precio <= 0 or v_precio >= 10000000000) then
      v_precio := null;
    end if;

    -- stock: número entero desde 0
    v_stock := null;
    if jsonb_typeof(f -> 'stock') = 'number' and (f ->> 'stock')::numeric between 0 and 1000000 then
      v_stock := floor((f ->> 'stock')::numeric)::integer;
    end if;

    select * into v_actual
      from public.precios p
     where (v_mod is not null and p.modelo_id = v_mod)
        or (v_acc is not null and p.accesorio_id = v_acc);

    if not found then
      if v_precio is null then
        v_ign := v_ign + 1;  -- no hay precio que guardar
        continue;
      end if;
      insert into public.precios_historial
        (lote_id, modelo_id, accesorio_id, existia, precio_despues, stock_despues)
      values (v_lote, v_mod, v_acc, false, v_precio, v_stock);
      insert into public.precios (modelo_id, accesorio_id, precio, stock, origen, lote_id)
      values (v_mod, v_acc, v_precio, v_stock, p_origen, v_lote);
      v_guardados := v_guardados + 1;
    else
      if v_precio is null and v_stock is null then
        v_ign := v_ign + 1;
        continue;
      end if;
      v_nuevo_p := coalesce(v_precio, v_actual.precio);
      v_nuevo_s := coalesce(v_stock, v_actual.stock);
      if v_nuevo_p = v_actual.precio and v_nuevo_s is not distinct from v_actual.stock then
        v_igual := v_igual + 1;
        continue;
      end if;
      insert into public.precios_historial
        (lote_id, modelo_id, accesorio_id, existia, precio_antes, stock_antes, origen_antes,
         lote_antes, precio_despues, stock_despues)
      values (v_lote, v_actual.modelo_id, v_actual.accesorio_id, true, v_actual.precio,
              v_actual.stock, v_actual.origen, v_actual.lote_id, v_nuevo_p, v_nuevo_s);
      update public.precios p
         set precio = v_nuevo_p, stock = v_nuevo_s, origen = p_origen,
             lote_id = v_lote, actualizado_en = now()
       where p.id = v_actual.id;
      v_guardados := v_guardados + 1;
    end if;
  end loop;

  if v_guardados = 0 then
    delete from public.precios_lotes l where l.id = v_lote;
    v_lote := null;
  else
    update public.precios_lotes l set guardados = v_guardados where l.id = v_lote;
  end if;

  return jsonb_build_object(
    'lote', v_lote,
    'guardados', v_guardados,
    'sin_cambio', v_igual,
    'no_encontrados', v_no,
    'ignorados', v_ign,
    'codigos_no_encontrados', to_jsonb(v_codigos));
end;
$$;

revoke execute on function public.guardar_precios(jsonb, text, text) from public, anon;
grant execute on function public.guardar_precios(jsonb, text, text) to authenticated;

-- 12. Deshace una carga: vuelve cada precio a como estaba antes
create or replace function public.deshacer_precios(p_lote bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  l          public.precios_lotes%rowtype;
  h          public.precios_historial%rowtype;
  v_actual   public.precios%rowtype;
  v_vueltos  integer := 0;
  v_omitidos integer := 0;
begin
  if not public.puede_cargar_precios() then
    raise exception 'Solo el equipo del panel puede deshacer cargas de precios' using errcode = '42501';
  end if;

  select * into l from public.precios_lotes x where x.id = p_lote for update;
  if not found then
    raise exception 'Esa carga de precios no existe.';
  end if;
  if l.deshecho_en is not null then
    raise exception 'Esa carga de precios ya se deshizo.';
  end if;

  for h in
    select * from public.precios_historial x where x.lote_id = p_lote order by x.id desc
  loop
    select * into v_actual
      from public.precios p
     where (h.modelo_id is not null and p.modelo_id = h.modelo_id)
        or (h.accesorio_id is not null and p.accesorio_id = h.accesorio_id);
    if not found or v_actual.lote_id is distinct from p_lote then
      v_omitidos := v_omitidos + 1;
      continue;
    end if;
    if not h.existia then
      delete from public.precios p where p.id = v_actual.id;
    else
      update public.precios p
         set precio = h.precio_antes, stock = h.stock_antes, origen = h.origen_antes,
             lote_id = h.lote_antes, actualizado_en = now()
       where p.id = v_actual.id;
    end if;
    v_vueltos := v_vueltos + 1;
  end loop;

  update public.precios_lotes x
     set deshecho_en = now(), deshecho_por = auth.uid()
   where x.id = p_lote;

  return jsonb_build_object('lote', p_lote, 'vueltos', v_vueltos, 'omitidos', v_omitidos);
end;
$$;

revoke execute on function public.deshacer_precios(bigint) from public, anon;
grant execute on function public.deshacer_precios(bigint) to authenticated;

-- 13. Para la pantalla "Precios y stock" del panel: cada motor y accesorio con su precio
create or replace function public.precios_panel()
returns table (
  tipo text, producto_id bigint, nombre text, detalle text, erp_id text, activo boolean,
  disponibilidad text, precio numeric, stock integer, origen text, actualizado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver los precios' using errcode = '42501';
  end if;
  return query
    select 'modelo'::text, m.id, m.codigo,
           replace(mo.tipo, '-', ' ') || ' - ' || mo.hp || ' HP',
           m.erp_id, m.activo, m.disponibilidad,
           p.precio, p.stock, p.origen, p.actualizado_en
      from public.modelos m
      join public.motores mo on mo.id = m.motor_id
      left join public.precios p on p.modelo_id = m.id
    union all
    select 'accesorio'::text, a.id,
           public.texto_accesorio(a.nombre, a.descripcion, a.marca, a.variante, a.pies),
           coalesce(f.sistema, 'otros'),
           a.erp_id, a.activo, null::text,
           p.precio, p.stock, p.origen, p.actualizado_en
      from public.accesorios a
      left join public.familias f on f.familia = a.familia
      left join public.precios p on p.accesorio_id = a.id;
end;
$$;

revoke execute on function public.precios_panel() from public, anon;
grant execute on function public.precios_panel() to authenticated;

-- 14. Las últimas cargas
create or replace function public.precios_cargas(p_limite integer default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver las cargas de precios' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(x order by x.id desc), '[]'::jsonb)
      from (
        select l.id, l.origen, l.archivo, l.creado_en, l.guardados, l.deshecho_en,
               e.nombre as creado_por
          from public.precios_lotes l
          left join public.equipo e on e.user_id = l.creado_por
         order by l.id desc
         limit least(greatest(coalesce(p_limite, 20), 1), 100)
      ) x);
end;
$$;

revoke execute on function public.precios_cargas(integer) from public, anon;
grant execute on function public.precios_cargas(integer) to authenticated;