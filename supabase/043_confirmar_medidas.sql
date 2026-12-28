-- 1. Historial de cambios de una cotización (también es la cola de avisos a Kommo)
create table if not exists public.cotizaciones_cambios (
  id              bigint generated always as identity primary key,
  cotizacion_id   uuid not null references public.cotizaciones (id) on delete cascade,
  tipo            text not null check (tipo in ('medidas', 'cortesia', 'cortesia_quitada')),
  detalle         jsonb not null,
  antes           jsonb,          -- la selección y los precios que había antes
  hecho_por       uuid references auth.users (id) on delete set null,
  hecho_en        timestamptz not null default now(),
  kommo_estado    text not null default 'pendiente'
                  check (kommo_estado in ('pendiente', 'procesando', 'enviado', 'error')),
  kommo_intentos  integer not null default 0,
  kommo_intento_en timestamptz,
  kommo_error     text
);
create index if not exists cotizaciones_cambios_cotizacion_idx
  on public.cotizaciones_cambios (cotizacion_id, id);
create index if not exists cotizaciones_cambios_kommo_idx
  on public.cotizaciones_cambios (id) where kommo_estado <> 'enviado';

alter table public.cotizaciones_cambios enable row level security;
revoke all on public.cotizaciones_cambios from public, anon, authenticated;
grant select, update on public.cotizaciones_cambios to service_role;

-- 2. Las medidas del modelo de una cotización: cuáles hay, qué se eligió y cuáles se pueden cambiar
create or replace function public.grupos_de_cotizacion(p_id uuid)
returns table (
  grupo text, nombre text, cantidad integer, opcional boolean, orden integer,
  valor jsonb, pendiente boolean, confirmada boolean,
  erps text[], textos text[], nombres text[])
language sql
stable
security definer
set search_path = ''
as $$
  with c as (select * from public.cotizaciones q where q.id = p_id),
  g as (
    select ma.grupo,
           (array_agg(coalesce(a.nombre, a.descripcion) order by ma.orden))[1] as nombre,
           max(coalesce(ma.cantidad, 1))::integer as cantidad,
           bool_and(ma.categoria = 'opcional') as opcional,
           min(ma.orden)::integer as orden,
           array_remove(array_agg(a.erp_id), null) as erps,
           array_agg(public.texto_accesorio(a.nombre, a.descripcion, a.marca, a.variante, a.pies)) as textos,
           array_agg(distinct coalesce(a.nombre, a.descripcion)) as nombres,
           count(*) as n
      from c
      join public.motores mo on mo.tipo = c.tipo_motor
      join public.modelos m on m.motor_id = mo.id and m.codigo = c.modelo
      join public.modelo_accesorios ma on ma.modelo_id = m.id
      join public.accesorios a on a.id = ma.accesorio_id and a.activo
     where ma.grupo is not null and ma.categoria in ('medida', 'opcional')
     group by ma.grupo
  )
  select g.grupo, g.nombre, g.cantidad, g.opcional, g.orden,
         case when g.grupo = 'extension'
              then case when c.seleccion ->> 'extConsultar' = 'true' then '"consultar"'::jsonb
                        else coalesce(c.seleccion -> 'extensiones', '{}'::jsonb) end
              else coalesce(c.seleccion -> 'medidas' -> g.grupo,
                            case when g.opcional then '"sin"'::jsonb else '"consultar"'::jsonb end)
         end,
         exists (
           select 1 from jsonb_array_elements(
                    case when jsonb_typeof(c.precios -> 'lineas') = 'array'
                         then c.precios -> 'lineas' else '[]'::jsonb end) l
            where l ->> 'estado' in ('a_confirmar', 'medida_por_confirmar')
              and (l ->> 'grupo' = g.grupo
                   or (l ->> 'grupo' is null
                       and regexp_replace(l ->> 'nombre', ' \([^()]*por confirmar\)$', '') = any (g.nombres)))),
         exists (
           select 1 from public.cotizaciones_cambios x,
                         jsonb_array_elements(x.detalle -> 'cambios') k
            where x.cotizacion_id = p_id and x.tipo = 'medidas' and k ->> 'grupo' = g.grupo),
         g.erps, g.textos, g.nombres
    from g cross join c
   -- con una sola opción un opcional no se elige, se agrega
   where not g.opcional or g.n >= 2;
$$;

-- 3. El texto de lo elegido: "Uflex, 44 pies", "1 de 10 pies y 2 de 20 pies", "Por confirmar"
create or replace function public.texto_medida(p_id uuid, p_grupo text, p_valor jsonb)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_partes text[];
begin
  if p_valor = '"consultar"'::jsonb then return 'Por confirmar'; end if;
  if p_valor = '"sin"'::jsonb then return 'No necesita'; end if;

  select array_agg(
           case when p_grupo = 'extension'
                then (p_valor ->> x.clave) || ' de ' || x.corto else x.corto end
           order by x.orden)
    into v_partes
    from (
      select public.clave_accesorio(a.descripcion) as clave, ma.orden,
             coalesce(nullif(concat_ws(', ', nullif(concat_ws(' ', a.marca, a.variante), ''),
                                       trim_scale(a.pies)::text || ' pies'), ''),
                      a.nombre, a.descripcion) as corto
        from public.cotizaciones c
        join public.motores mo on mo.tipo = c.tipo_motor
        join public.modelos m on m.motor_id = mo.id and m.codigo = c.modelo
        join public.modelo_accesorios ma on ma.modelo_id = m.id and ma.grupo = p_grupo
        join public.accesorios a on a.id = ma.accesorio_id
       where c.id = p_id) x
   where case when p_grupo = 'extension'
              then coalesce((p_valor ->> x.clave)::integer, 0) > 0
              else p_valor #>> '{}' = x.clave end;

  if p_grupo = 'extension' then
    return coalesce(array_to_string(v_partes, ' y '), 'No necesita');
  end if;
  return coalesce(v_partes[1], 'Otra medida');
end;
$$;

-- 4. Cómo quedaría la cotización con esas medidas
create or replace function public.aplicar_medidas(p_id uuid, p_cambios jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c          public.cotizaciones%rowtype;
  g          record;
  r          record;
  v_valor    jsonb;
  v_sel      jsonb;
  v_calculo  jsonb;
  v_lineas   jsonb;
  v_nuevas   jsonb;
  v_n        numeric;
  v_cambios  jsonb := '[]'::jsonb;
  v_tocados  text[] := '{}';
  v_equipo   numeric;
  v_motor    numeric;
  v_pend     integer;
  v_orden    constant jsonb :=
    '{"motor":0,"propulsion":1,"control":2,"electrico":3,"alimentacion":4,"otros":5,"incluido":6}';
begin
  select * into c from public.cotizaciones q where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  if c.precios is null or c.precios ? 'error' or (c.precios ->> 'total') is null then
    raise exception 'Esta cotización no guardó precios: no se pueden cambiar sus medidas.';
  end if;
  if p_cambios is null or jsonb_typeof(p_cambios) <> 'object' then
    raise exception 'Las medidas no llegaron bien. Vuelve a elegirlas.';
  end if;

  v_sel := c.seleccion;
  for r in select key as grupo, value as valor from jsonb_each(p_cambios) loop
    select * into g from public.grupos_de_cotizacion(p_id) x where x.grupo = r.grupo;
    if not found or not (g.pendiente or g.confirmada) then
      raise exception 'Una de las medidas ya no se puede cambiar en esta cotización. Vuelve a abrirla.';
    end if;
    v_valor := r.valor;

    if r.grupo = 'extension' and jsonb_typeof(v_valor) = 'object' then
      if exists (
        select 1 from jsonb_each(v_valor) e
         where jsonb_typeof(e.value) <> 'number'
            or (e.value)::text !~ '^[0-9]$'
            or not exists (
              select 1 from public.opciones_de_medida(p_id, r.grupo) o where o.clave = e.key)) then
        raise exception 'Una de las extensiones no es de este modelo o su cantidad no es válida.';
      end if;
      select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_valor
        from jsonb_each(v_valor) e where (e.value)::text <> '0';
      v_sel := v_sel || jsonb_build_object('extConsultar', false, 'extensiones', v_valor);
    elsif r.grupo = 'extension' and v_valor = '"consultar"'::jsonb then
      v_sel := v_sel || jsonb_build_object('extConsultar', true, 'extensiones', '{}'::jsonb);
    elsif r.grupo <> 'extension' and jsonb_typeof(v_valor) = 'string'
          and (v_valor = '"consultar"'::jsonb
               or (g.opcional and v_valor = '"sin"'::jsonb)
               or exists (select 1 from public.opciones_de_medida(p_id, r.grupo) o
                           where o.clave = v_valor #>> '{}')) then
      v_sel := jsonb_set(v_sel, '{medidas}',
                 coalesce(v_sel -> 'medidas', '{}'::jsonb) || jsonb_build_object(r.grupo, v_valor));
    else
      raise exception 'Esa medida no es de este modelo.';
    end if;

    if v_valor is distinct from g.valor then
      v_tocados := v_tocados || r.grupo;
      v_cambios := v_cambios || jsonb_build_object(
        'grupo', r.grupo, 'nombre', g.nombre,
        'antes', public.texto_medida(p_id, r.grupo, g.valor),
        'ahora', public.texto_medida(p_id, r.grupo, v_valor));
    end if;
  end loop;

  v_calculo := public.calcular_precios(c.tipo_motor, c.modelo, v_sel);
  if v_calculo is null then
    raise exception 'Este modelo ya no está en el catálogo: no se pueden cambiar sus medidas.';
  end if;

  select jsonb_agg(jsonb_build_object('n', n, 'l', l) order by n) into v_lineas
    from jsonb_array_elements(c.precios -> 'lineas') with ordinality t(l, n);

  for g in select * from public.grupos_de_cotizacion(p_id) x where x.grupo = any (v_tocados) loop
    select min((x ->> 'n')::numeric) into v_n
      from jsonb_array_elements(v_lineas) x
     where public.linea_es_de_grupo(x -> 'l', g.grupo, g.erps, g.textos, g.nombres);

    select coalesce(jsonb_agg(l || jsonb_build_object('grupo', g.grupo) order by n), '[]'::jsonb)
      into v_nuevas
      from jsonb_array_elements(v_calculo -> 'lineas') with ordinality t(l, n)
     where public.linea_es_de_grupo(l, g.grupo, g.erps, g.textos, g.nombres);

    -- sus códigos y precios, para la nota de Kommo
    select jsonb_agg(case when k ->> 'grupo' = g.grupo
                          then k || jsonb_build_object('lineas', v_nuevas) else k end order by n)
      into v_cambios
      from jsonb_array_elements(v_cambios) with ordinality t(k, n);

    select coalesce(jsonb_agg(x), '[]'::jsonb) into v_lineas
      from jsonb_array_elements(v_lineas) x
     where not public.linea_es_de_grupo(x -> 'l', g.grupo, g.erps, g.textos, g.nombres);

    select v_lineas || coalesce(jsonb_agg(jsonb_build_object(
             'n', coalesce(v_n, 1000 + g.orden) + n * 0.01, 'l', l)), '[]'::jsonb)
      into v_lineas
      from jsonb_array_elements(v_nuevas) with ordinality t(l, n);
  end loop;

  select jsonb_agg(x -> 'l' order by (v_orden ->> (x -> 'l' ->> 'seccion'))::int, (x ->> 'n')::numeric)
    into v_lineas
    from jsonb_array_elements(v_lineas) x;

  select coalesce(sum((l ->> 'importe')::numeric)
                    filter (where l ->> 'seccion' <> 'motor'
                              and l ->> 'estado' in ('ok', 'medida_por_confirmar')), 0),
         count(*) filter (where l ->> 'estado' in ('a_confirmar', 'sin_precio'))
    into v_equipo, v_pend
    from jsonb_array_elements(v_lineas) l;
  v_motor := (c.precios ->> 'motor')::numeric;

  return jsonb_build_object(
    'seleccion', v_sel,
    'cambios', v_cambios,
    'precios', c.precios || jsonb_build_object(
      'lineas', v_lineas,
      'equipamiento', v_equipo,
      'total', coalesce(v_motor, 0) + v_equipo,
      'pendientes', v_pend,
      'parcial', v_pend > 0));
end;
$$;

-- las opciones de una medida, con su clave (la misma que usa la web) y su precio de hoy
create or replace function public.opciones_de_medida(p_id uuid, p_grupo text)
returns table (clave text, texto text, precio numeric, orden integer)
language sql
stable
security definer
set search_path = ''
as $$
  select public.clave_accesorio(a.descripcion),
         coalesce(nullif(concat_ws(', ', nullif(concat_ws(' ', a.marca, a.variante), ''),
                                   trim_scale(a.pies)::text || ' pies'), ''),
                  a.nombre, a.descripcion),
         p.precio,
         ma.orden::integer
    from public.cotizaciones c
    join public.motores mo on mo.tipo = c.tipo_motor
    join public.modelos m on m.motor_id = mo.id and m.codigo = c.modelo
    join public.modelo_accesorios ma on ma.modelo_id = m.id and ma.grupo = p_grupo
    join public.accesorios a on a.id = ma.accesorio_id and a.activo
    left join public.precios p on p.accesorio_id = a.id
   where c.id = p_id;
$$;

-- si una línea de la cotización pertenece a una medida
create or replace function public.linea_es_de_grupo(
  l jsonb, p_grupo text, p_erps text[], p_textos text[], p_nombres text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when l ->> 'seccion' in ('motor', 'incluido') then false
    when l ? 'grupo' then l ->> 'grupo' = p_grupo
    when l ->> 'erp_id' is not null then l ->> 'erp_id' = any (p_erps)
    when l ->> 'nombre' ~ 'por confirmar\)$'
      then regexp_replace(l ->> 'nombre', ' \([^()]*por confirmar\)$', '') = any (p_nombres)
    else l ->> 'nombre' = any (p_textos)
  end;
$$;

-- 5. Los datos del PDF, con los precios que se le pidan (los guardados o los de una vista previa)

create or replace function public.datos_pdf(p_id uuid, p_precios jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c            record;
  v_visible    boolean;
  v_prueba     boolean;
  v_dias       integer;
  v_foto_motor text;
begin
  select q.id, q.creada_en, q.nombre, q.apellidos, q.celular, q.tipo_documento, q.documento,
         q.ciudad_puerto, q.cotiza_como_empresa, q.empresa_razon_social, q.empresa_ruc,
         q.tipo_motor, q.modelo
    into c
    from public.cotizaciones q
   where q.id = p_id;

  select coalesce((select a.valor = 'true'::jsonb from public.ajustes a
                    where a.clave = 'precios_visibles'), false) into v_visible;
  select coalesce((select a.valor = 'true'::jsonb from public.ajustes a
                    where a.clave = 'precios_de_prueba'), true) into v_prueba;
  select coalesce((select (a.valor #>> '{}')::integer from public.ajustes a
                    where a.clave = 'dias_validez'), 7) into v_dias;

  select coalesce(m.foto, case m.mando when 'popero' then mo.foto_popero
                                       else mo.foto_remoto end)
    into v_foto_motor
    from public.modelos m
    join public.motores mo on mo.id = m.motor_id
   where m.codigo = c.modelo and mo.tipo = c.tipo_motor
   order by m.activo desc, m.id
   limit 1;

  return jsonb_build_object(
    'visible', true,
    'prueba', (not v_visible) or v_prueba,
    'codigo', 'GR-' || upper(left(c.id::text, 6)),
    'creada_en', c.creada_en,
    'valida_hasta', c.creada_en + make_interval(days => v_dias),
    'cliente', trim(c.nombre || ' ' || coalesce(c.apellidos, '')),
    'celular', c.celular,
    'tipo_documento', c.tipo_documento,
    'documento', c.documento,
    'ciudad', c.ciudad_puerto,
    'empresa', case when c.cotiza_como_empresa then c.empresa_razon_social end,
    'ruc', case when c.cotiza_como_empresa then c.empresa_ruc end,
    'tipo_motor', c.tipo_motor,
    'modelo', c.modelo,
    'foto_motor', v_foto_motor,
    -- el nombre y lo que trae cada cortesía, su valor es interno y no sale de aquí
    'cortesias', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'nombre', x.nombre, 'tipo', x.tipo,
               'trae', (select coalesce(jsonb_agg(d ->> 'descripcion'), '[]'::jsonb)
                          from jsonb_array_elements(x.detalle) d)) order by x.id), '[]'::jsonb)
        from public.cotizaciones_cortesias x
       where x.cotizacion_id = p_id and x.quitada_en is null),
    'precios', case
      when p_precios is null or p_precios ? 'error' then null
      else jsonb_set(p_precios, '{lineas}', (
        select coalesce(jsonb_agg(
                 (l - 'erp_id' - 'grupo')
                 || case when x.foto is not null
                         then jsonb_build_object('foto', x.foto) else '{}'::jsonb end
                 || case when l ->> 'seccion' in ('incluido', 'otros')
                         then jsonb_build_object('sistema', coalesce(x.sistema, 'otros'))
                         else '{}'::jsonb end
                 order by n), '[]'::jsonb)
          from jsonb_array_elements(p_precios -> 'lineas') with ordinality t(l, n)
          -- su accesorio: por el código del ERP y, si la línea no tiene, por su nombre
          left join lateral (
            select a.foto, f.sistema
              from public.accesorios a
              left join public.familias f on f.familia = a.familia
             where l ->> 'seccion' <> 'motor'
               and (a.erp_id = l ->> 'erp_id'
                    or (l ->> 'erp_id' is null
                        and (public.texto_accesorio(a.nombre, a.descripcion, a.marca,
                                                    a.variante, a.pies) = l ->> 'nombre'
                             or a.nombre = regexp_replace(l ->> 'nombre',
                                             ' \([^()]*por confirmar\)$', ''))))
             order by a.activo desc, (a.foto is not null) desc, a.id
             limit 1) x on true))
    end);
end;
$$;

create or replace function public.cotizacion_pdf(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c        record;
  v_equipo boolean := public.es_equipo();
begin
  select q.creada_en, q.precios into c from public.cotizaciones q where q.id = p_id;
  if not found then
    return null;
  end if;
  -- un cliente solo puede pedirla en las 24 horas siguientes
  if not v_equipo and c.creada_en < now() - interval '24 hours' then
    return null;
  end if;
  if not v_equipo and not coalesce((select a.valor = 'true'::jsonb from public.ajustes a
                                     where a.clave = 'precios_visibles'), false) then
    return jsonb_build_object('visible', false);
  end if;
  return public.datos_pdf(p_id, c.precios);
end;
$$;

-- 6. Las tres funciones del panel: leer las medidas, ver cómo quedaría y guardar

create or replace function public.cotizacion_medidas(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver las cotizaciones' using errcode = '42501';
  end if;
  select q.seleccion, q.precios into c from public.cotizaciones q where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;

  return jsonb_build_object(
    'version', md5(c.seleccion::text || coalesce(c.precios::text, '')),
    'grupos', case
      when c.precios is null or c.precios ? 'error' then '[]'::jsonb
      else (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'grupo', g.grupo,
                 'nombre', g.nombre,
                 'cantidad', g.cantidad,
                 'opcional', g.opcional,
                 'valor', case when g.pendiente then '"consultar"'::jsonb else g.valor end,
                 'texto', case when g.pendiente then 'Por confirmar'
                               else public.texto_medida(p_id, g.grupo, g.valor) end,
                 'pendiente', g.pendiente,
                 'cambio', (
                   select jsonb_build_object('antes', k ->> 'antes', 'por', e.nombre, 'en', x.hecho_en)
                     from public.cotizaciones_cambios x
                     cross join lateral jsonb_array_elements(x.detalle -> 'cambios') k
                     left join public.equipo e on e.user_id = x.hecho_por
                    where x.cotizacion_id = p_id and x.tipo = 'medidas' and k ->> 'grupo' = g.grupo
                    order by x.id desc limit 1),
                 'opciones', (
                   select jsonb_agg(jsonb_build_object(
                            'clave', o.clave, 'texto', o.texto, 'precio', o.precio) order by o.orden)
                     from public.opciones_de_medida(p_id, g.grupo) o))
               order by g.orden), '[]'::jsonb)
          from public.grupos_de_cotizacion(p_id) g
         where g.pendiente or g.confirmada)
    end);
end;
$$;

create or replace function public.cotizacion_medidas_previa(p_id uuid, p_cambios jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_precios jsonb;
  v_datos   jsonb;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver las cotizaciones' using errcode = '42501';
  end if;
  if p_cambios = '{}'::jsonb then
    select q.precios into v_precios from public.cotizaciones q where q.id = p_id;
    if not found then
      raise exception 'Esa cotización no existe.';
    end if;
  else
    v_precios := public.aplicar_medidas(p_id, p_cambios) -> 'precios';
  end if;
  v_datos := public.datos_pdf(p_id, v_precios);
  return v_datos || jsonb_build_object('documento',
    repeat('*', greatest(length(v_datos ->> 'documento') - 3, 0)) || right(v_datos ->> 'documento', 3));
end;
$$;

create or replace function public.guardar_medidas(p_id uuid, p_cambios jsonb, p_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c        record;
  v        jsonb;
  v_usado  numeric;
  v_tope   numeric;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede cambiar las medidas' using errcode = '42501';
  end if;
  select q.seleccion, q.precios into c from public.cotizaciones q where q.id = p_id for update;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  if md5(c.seleccion::text || coalesce(c.precios::text, '')) is distinct from p_version then
    raise exception 'Otra persona cambió esta cotización mientras la tenías abierta. Vuelve a abrirla para ver lo último.';
  end if;

  v := public.aplicar_medidas(p_id, p_cambios);
  if jsonb_array_length(v -> 'cambios') = 0 then
    raise exception 'No hay medidas nuevas para guardar.';
  end if;

  -- las cortesías ya agregadas tienen que seguir cabiendo en el tope (1.5 % del total)
  select coalesce(sum(x.valor), 0) into v_usado
    from public.cotizaciones_cortesias x
   where x.cotizacion_id = p_id and x.quitada_en is null;
  if v_usado > 0 then
    if (v -> 'precios' ->> 'parcial')::boolean then
      raise exception 'Esta cotización tiene cortesías y el total quedaría incompleto. Quita las cortesías primero.';
    end if;
    v_tope := floor((v -> 'precios' ->> 'total')::numeric * 1.5) / 100;
    if v_usado > v_tope then
      raise exception 'Con estas medidas el tope de cortesías baja a S/ % y ya se usaron S/ %. Quita una cortesía primero.',
        to_char(v_tope, 'FM999G999G990D00'), to_char(v_usado, 'FM999G999G990D00');
    end if;
  end if;

  update public.cotizaciones q
     set seleccion = v -> 'seleccion', precios = v -> 'precios'
   where q.id = p_id;

  insert into public.cotizaciones_cambios (cotizacion_id, tipo, detalle, antes, hecho_por)
  values (p_id, 'medidas',
          jsonb_build_object(
            'cambios', v -> 'cambios',
            'total_antes', c.precios -> 'total',
            'total_ahora', v -> 'precios' -> 'total',
            'parcial', v -> 'precios' -> 'parcial',
            'por', (select e.nombre from public.equipo e where e.user_id = auth.uid())),
          jsonb_build_object('seleccion', c.seleccion, 'precios', c.precios),
          auth.uid());
end;
$$;

-- 7. Las cortesías que se agregan o se quitan también se avisan en Kommo

create or replace function public.anotar_cortesia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or (old.quitada_en is null and new.quitada_en is not null) then
    insert into public.cotizaciones_cambios (cotizacion_id, tipo, detalle, hecho_por)
    values (new.cotizacion_id,
            case when tg_op = 'INSERT' then 'cortesia' else 'cortesia_quitada' end,
            jsonb_build_object('nombre', new.nombre, 'codigo', new.codigo, 'valor', new.valor,
              'por', (select e.nombre from public.equipo e
                       where e.user_id = case when tg_op = 'INSERT' then new.agregada_por
                                              else new.quitada_por end)),
            case when tg_op = 'INSERT' then new.agregada_por else new.quitada_por end);
  end if;
  return null;
end;
$$;
drop trigger if exists anotar_cortesia on public.cotizaciones_cortesias;
create trigger anotar_cortesia
  after insert or update of quitada_en on public.cotizaciones_cortesias
  for each row execute function public.anotar_cortesia();

-- 8. Turno para la función de Kommo: entrega los avisos pendientes de leads que ya existen

create or replace function public.tomar_cambios_kommo()
returns table (id bigint, cotizacion_id uuid, tipo text, detalle jsonb, hecho_en timestamptz)
language sql
set search_path = ''
as $$
  update public.cotizaciones_cambios x
     set kommo_estado = 'procesando',
         kommo_intentos = x.kommo_intentos + 1,
         kommo_intento_en = now()
   where x.id in (
     select y.id
       from public.cotizaciones_cambios y
       join public.cotizaciones q on q.id = y.cotizacion_id and q.kommo_lead_id is not null
      where y.kommo_intentos < 5
        and (y.kommo_estado = 'pendiente'
             or (y.kommo_estado = 'error'
                 and y.kommo_intento_en < now() - make_interval(mins => 5 * y.kommo_intentos))
             or (y.kommo_estado = 'procesando'
                 and y.kommo_intento_en < now() - interval '3 minutes'))
      order by y.id
      limit 10
      for update of y skip locked)
  returning x.id, x.cotizacion_id, x.tipo, x.detalle, x.hecho_en;
$$;

-- 9. La lista del panel: cuántas medidas faltan y quién las confirmó

create or replace function public.cotizaciones_panel(p_limite integer default 300)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver las cotizaciones' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(x order by x.creada_en desc), '[]'::jsonb)
      from (
        select c.id,
               'GR-' || upper(left(c.id::text, 6))             as codigo,
               c.creada_en,
               trim(c.nombre || ' ' || coalesce(c.apellidos, '')) as cliente,
               c.celular,
               c.ciudad_puerto,
               case when c.cotiza_como_empresa then c.empresa_razon_social end as empresa,
               case when c.cotiza_como_empresa then c.empresa_ruc end          as empresa_ruc,
               c.tipo_motor,
               c.modelo,
               case when c.precios is null or c.precios ? 'error' then null
                    else (c.precios ->> 'total')::numeric end   as total,
               coalesce((c.precios ->> 'parcial')::boolean, false) as parcial,
               f.faltan > 0                                     as por_confirmar,
               f.faltan                                         as medidas_faltan,
               (select jsonb_build_object('por', e.nombre, 'en', k.hecho_en)
                  from public.cotizaciones_cambios k
                  left join public.equipo e on e.user_id = k.hecho_por
                 where k.cotizacion_id = c.id and k.tipo = 'medidas'
                 order by k.id desc limit 1)                    as medidas_cambio,
               c.estado,
               c.kommo_estado,
               c.kommo_lead_id,
               c.kommo_intentos
          from public.cotizaciones c
          -- con precios se cuentan las líneas por confirmar; sin precios, lo que marcó el cliente
          cross join lateral (
            select case
              when jsonb_typeof(c.precios -> 'lineas') = 'array' then (
                select count(*) from jsonb_array_elements(c.precios -> 'lineas') l
                 where l ->> 'estado' in ('a_confirmar', 'medida_por_confirmar'))
              else (
                select count(*) from jsonb_each_text(
                         case when jsonb_typeof(c.seleccion -> 'medidas') = 'object'
                              then c.seleccion -> 'medidas' else '{}'::jsonb end) m
                 where m.value = 'consultar')
                + case when c.seleccion ->> 'extConsultar' = 'true' then 1 else 0 end
            end as faltan) f
         order by c.creada_en desc
         limit least(greatest(coalesce(p_limite, 300), 1), 1000)
      ) x);
end;
$$;

-- 10. Permisos: las internas no las llama nadie desde fuera

revoke execute on function public.grupos_de_cotizacion(uuid)                          from public, anon, authenticated;
revoke execute on function public.texto_medida(uuid, text, jsonb)                     from public, anon, authenticated;
revoke execute on function public.aplicar_medidas(uuid, jsonb)                        from public, anon, authenticated;
revoke execute on function public.opciones_de_medida(uuid, text)                      from public, anon, authenticated;
revoke execute on function public.linea_es_de_grupo(jsonb, text, text[], text[], text[]) from public, anon, authenticated;
revoke execute on function public.datos_pdf(uuid, jsonb)                              from public, anon, authenticated;
revoke execute on function public.anotar_cortesia()                                   from public, anon, authenticated;
revoke execute on function public.tomar_cambios_kommo()                               from public, anon, authenticated;
revoke execute on function public.cotizacion_medidas(uuid)                            from public, anon;
revoke execute on function public.cotizacion_medidas_previa(uuid, jsonb)              from public, anon;
revoke execute on function public.guardar_medidas(uuid, jsonb, text)                  from public, anon;
revoke execute on function public.cotizaciones_panel(integer)                         from public, anon;
revoke execute on function public.cotizacion_pdf(uuid)                                from public;

grant execute on function public.cotizacion_medidas(uuid)               to authenticated;
grant execute on function public.cotizacion_medidas_previa(uuid, jsonb) to authenticated;
grant execute on function public.guardar_medidas(uuid, jsonb, text)     to authenticated;
grant execute on function public.cotizaciones_panel(integer)            to authenticated;
grant execute on function public.cotizacion_pdf(uuid)                   to anon, authenticated;
grant execute on function public.tomar_cambios_kommo()                  to service_role;