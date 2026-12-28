-- 1. Lo que se puede cambiar en una cotización
drop function if exists public.grupos_de_cotizacion(uuid);
create function public.grupos_de_cotizacion(p_id uuid)
returns table (
  grupo text, nombre text, cantidad integer, opcional boolean, orden integer,
  familia text, base text, claves text[],
  valor jsonb, pendiente boolean, confirmada boolean,
  erps text[], textos text[], nombres text[])
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select q.*, coalesce(q.seleccion, '{}'::jsonb) as sel
      from public.cotizaciones q
     where q.id = p_id and not coalesce(q.sin_equipamiento, false)
  ),
  a as (
    select ma.grupo as g0, ma.categoria, ma.orden, coalesce(ma.cantidad, 1) as cantidad,
           x.erp_id, x.familia, coalesce(x.nombre, x.descripcion) as nombre,
           public.texto_accesorio(x.nombre, x.descripcion, x.marca, x.variante, x.pies) as texto,
           public.clave_accesorio(x.descripcion) as clave,
           -- se elige entre varias, un opcional con una sola opción solo se agrega o se quita
           ma.categoria = 'medida'
             or (ma.grupo is not null
                 and (count(*) over (partition by ma.grupo) >= 2
                      or coalesce(c.sel -> 'medidas' ->> ma.grupo, 'sin') <> 'sin')) as elige
      from c
      join public.motores mo on mo.tipo = c.tipo_motor
      join public.modelos m on m.motor_id = mo.id and m.codigo = c.modelo
      join public.modelo_accesorios ma on ma.modelo_id = m.id
      join public.accesorios x on x.id = ma.accesorio_id and x.activo
     where ma.categoria in ('medida', 'opcional')
  ),
  g as (
    select case when a.elige then a.g0 else 'agregado:' || a.clave end as grupo,
           a.elige,
           min(a.g0) as g0,
           (array_agg(a.nombre order by a.orden))[1] as nombre,
           (array_agg(a.familia order by a.orden))[1] as familia,
           max(a.cantidad)::integer as cantidad,
           bool_and(a.categoria = 'opcional') as opcional,
           min(a.orden)::integer as orden,
           array_agg(a.clave) as claves,
           array_agg(a.erp_id) as erps,
           array_agg(a.texto) as textos,
           array_agg(distinct a.nombre) as nombres
      from a
     group by 1, 2
  ),
  v as (
    select g.grupo, g.elige, g.g0, g.nombre, g.familia, g.cantidad, g.orden, g.claves,
           g.erps, g.textos, g.nombres, c.lineas,
           -- si se cotizó sin ese accesorio, se puede dejar sin él aunque hoy el modelo lo pida
           g.opcional or coalesce(c.sel -> 'medidas' ->> g.grupo = 'sin', false) as opcional,
           case
             -- un opcional está si tiene su línea: antes pudo ser obligatorio
             when not g.elige then
               case when exists (select 1 from jsonb_array_elements(c.lineas) l
                                  where public.linea_es_de_grupo(l, g.grupo, array_remove(g.erps, null),
                                                                 g.textos, g.nombres))
                    then '"si"'::jsonb else '"sin"'::jsonb end
             when g.grupo = 'extension' then
               case when c.sel ->> 'extConsultar' = 'true' then '"consultar"'::jsonb
                    else coalesce(c.sel -> 'extensiones', '{}'::jsonb) end
             when g.opcional and coalesce(c.sel -> 'medidas' ->> g.grupo, 'sin') = 'sin' then
               coalesce((select to_jsonb(a.clave)
                           from a, jsonb_array_elements(c.lineas) l
                          where a.g0 = g.grupo and a.erp_id = l ->> 'erp_id'
                            and l ->> 'seccion' not in ('motor', 'incluido')
                          limit 1), '"sin"'::jsonb)
             else coalesce(c.sel -> 'medidas' -> g.grupo, '"consultar"'::jsonb)
           end as valor
      from g
      cross join (
        select c.sel, case when jsonb_typeof(c.precios -> 'lineas') = 'array'
                           then c.precios -> 'lineas' else '[]'::jsonb end as lineas
          from c) c
  )
  select v.grupo, v.nombre, v.cantidad, v.opcional, v.orden, v.familia, v.g0, v.claves,
         v.valor,
         v.elige and exists (
           select 1 from jsonb_array_elements(v.lineas) l
            where l ->> 'estado' in ('a_confirmar', 'medida_por_confirmar')
              and (l ->> 'grupo' = v.grupo
                   or (l ->> 'grupo' is null
                       and regexp_replace(l ->> 'nombre', ' \([^()]*por confirmar\)$', '') = any (v.nombres)))),
         exists (
           select 1 from public.cotizaciones_cambios x,
                         jsonb_array_elements(x.detalle -> 'cambios') k
            where x.cotizacion_id = p_id and x.tipo = 'medidas' and k ->> 'grupo' = v.grupo),
         array_remove(v.erps || e.erps, null), v.textos || e.textos, v.nombres
    from v
    -- lo que eligió el cliente puede haberse archivado después: también es de este grupo
    cross join lateral (
      select coalesce(array_agg(x.erp_id), '{}') as erps,
             coalesce(array_agg(public.texto_accesorio(x.nombre, x.descripcion, x.marca,
                                                       x.variante, x.pies)), '{}') as textos
        from public.accesorios x
       where v.elige
         and case when jsonb_typeof(v.valor) = 'object'
                  then v.valor ? public.clave_accesorio(x.descripcion)
                  else v.valor #>> '{}' = public.clave_accesorio(x.descripcion) end) e;
$$;

-- 2. El texto de lo elegido, aunque ese accesorio ya no se ofrezca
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
  if p_grupo like 'agregado:%' then
    return case when p_valor = '"si"'::jsonb then 'Sí lo lleva' else 'No lo lleva' end;
  end if;
  if p_valor = '"consultar"'::jsonb then return 'Por confirmar'; end if;
  if p_valor = '"sin"'::jsonb then return 'No necesita'; end if;

  select array_agg(
           case when p_grupo = 'extension'
                then (p_valor ->> x.clave) || ' de ' || x.corto else x.corto end
           order by x.pies, x.clave)
    into v_partes
    from (
      select distinct on (public.clave_accesorio(a.descripcion))
             public.clave_accesorio(a.descripcion) as clave, a.pies,
             coalesce(nullif(concat_ws(', ', nullif(concat_ws(' ', a.marca, a.variante), ''),
                                       trim_scale(a.pies)::text || ' pies'), ''),
                      a.nombre, a.descripcion) as corto
        from public.accesorios a
       order by public.clave_accesorio(a.descripcion), a.activo desc, a.id) x
   where case when p_grupo = 'extension'
              then coalesce((p_valor ->> x.clave)::integer, 0) > 0
              else p_valor #>> '{}' = x.clave end;

  if p_grupo = 'extension' then
    return coalesce(array_to_string(v_partes, ' y '), 'No necesita');
  end if;
  return coalesce(v_partes[1], 'Otra medida');
end;
$$;

-- 3. Las opciones que se pueden elegir hoy, con su precio de hoy
create or replace function public.opciones_de_medida(p_id uuid, p_grupo text)
returns table (clave text, texto text, precio numeric, orden integer)
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_grupo like 'agregado:%' then 'si'
              else public.clave_accesorio(a.descripcion) end,
         coalesce(nullif(concat_ws(', ', nullif(concat_ws(' ', a.marca, a.variante), ''),
                                   trim_scale(a.pies)::text || ' pies'), ''),
                  a.nombre, a.descripcion),
         p.precio,
         ma.orden::integer
    from public.cotizaciones c
    join public.motores mo on mo.tipo = c.tipo_motor
    join public.modelos m on m.motor_id = mo.id and m.codigo = c.modelo
    join public.modelo_accesorios ma on ma.modelo_id = m.id
     and case when p_grupo like 'agregado:%' then ma.categoria = 'opcional'
              else ma.grupo = p_grupo end
    join public.accesorios a on a.id = ma.accesorio_id and a.activo
     and (p_grupo not like 'agregado:%'
          or 'agregado:' || public.clave_accesorio(a.descripcion) = p_grupo)
    left join public.precios p on p.accesorio_id = a.id
   where c.id = p_id;
$$;

-- 4. Cómo quedaría la cotización: solo cambia lo tocado, con el precio de hoy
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
  v_estaba   boolean;
  v_orden    constant jsonb :=
    '{"motor":0,"propulsion":1,"control":2,"electrico":3,"alimentacion":4,"otros":5,"incluido":6}';
begin
  select * into c from public.cotizaciones q where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  if c.precios is null or c.precios ? 'error' or (c.precios ->> 'total') is null then
    raise exception 'Esta cotización no guardó precios: no se puede cambiar.';
  end if;
  if p_cambios is null or jsonb_typeof(p_cambios) <> 'object' then
    raise exception 'Los cambios no llegaron bien. Vuelve a elegirlos.';
  end if;

  v_sel := coalesce(c.seleccion, '{}'::jsonb);
  for r in select key as grupo, value as valor from jsonb_each(p_cambios) loop
    select * into g from public.grupos_de_cotizacion(p_id) x where x.grupo = r.grupo;
    -- una medida que no estaba en la cotización (se agregó después al modelo) no se toca
    if not found or (g.valor = '"consultar"'::jsonb and not (g.pendiente or g.confirmada)) then
      raise exception 'Uno de los accesorios ya no se puede cambiar en esta cotización. Vuelve a abrirla.';
    end if;
    v_valor := r.valor;

    if r.grupo like 'agregado:%' then
      if v_valor not in ('"si"'::jsonb, '"sin"'::jsonb) then
        raise exception 'Ese accesorio solo se puede agregar o quitar.';
      end if;
      v_sel := v_sel || jsonb_build_object('agregados',
                 (coalesce(v_sel -> 'agregados', '[]'::jsonb) - g.claves)
                 || case when v_valor = '"si"'::jsonb then to_jsonb(g.claves) else '[]'::jsonb end);
    elsif r.grupo = 'extension' and jsonb_typeof(v_valor) = 'object' then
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
      v_sel := v_sel || jsonb_build_object('medidas',
                 coalesce(v_sel -> 'medidas', '{}'::jsonb) || jsonb_build_object(r.grupo, v_valor));
      if g.opcional then
        v_sel := v_sel || jsonb_build_object('agregados',
                   (coalesce(v_sel -> 'agregados', '[]'::jsonb) - g.claves)
                   || case when cardinality(g.claves) = 1 and v_valor #>> '{}' = g.claves[1]
                           then to_jsonb(g.claves) else '[]'::jsonb end);
      end if;
    else
      raise exception 'Esa medida no es de este modelo.';
    end if;

    if v_valor is distinct from g.valor then
      v_tocados := v_tocados || r.grupo;
      v_cambios := v_cambios || jsonb_build_object(
        'grupo', r.grupo, 'nombre', g.nombre, 'familia', g.familia,
        'antes', public.texto_medida(p_id, r.grupo, g.valor),
        'ahora', public.texto_medida(p_id, r.grupo, v_valor));
    end if;
  end loop;

  v_calculo := public.calcular_precios(c.tipo_motor, c.modelo, v_sel);
  if v_calculo is null then
    raise exception 'Este modelo ya no está en el catálogo: no se puede cambiar.';
  end if;

  select jsonb_agg(jsonb_build_object('n', n, 'l', l) order by n) into v_lineas
    from jsonb_array_elements(c.precios -> 'lineas') with ordinality t(l, n);

  for g in select * from public.grupos_de_cotizacion(p_id) x where x.grupo = any (v_tocados) loop
    select min((x ->> 'n')::numeric) into v_n
      from jsonb_array_elements(v_lineas) x
     where public.linea_es_de_grupo(x -> 'l', g.grupo, g.erps, g.textos, g.nombres);

    v_estaba := case when jsonb_typeof(g.valor) = 'object'
                     then exists (select 1 from jsonb_each(g.valor) e where (e.value)::text <> '0')
                     else g.valor <> '"sin"'::jsonb end;
    if v_estaba and v_n is null then
      raise exception 'No se encontró «%» entre los accesorios de esta cotización, así que no se puede cambiar aquí. Haz una cotización nueva.', g.nombre;
    end if;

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

-- 5. Lo que ve el panel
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
  select q.seleccion, q.precios, q.creada_en into c from public.cotizaciones q where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;

  return jsonb_build_object(
    'version', md5(c.seleccion::text || coalesce(c.precios::text, '')),
    'valida_hasta', c.creada_en + make_interval(days => coalesce(
      (select (a.valor #>> '{}')::integer from public.ajustes a where a.clave = 'dias_validez'), 7)),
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
                 -- lo que cuesta en la cotización guardada
                 'importe', (
                   select case when bool_or(l ->> 'importe' is null) then null
                               else coalesce(sum((l ->> 'importe')::numeric), 0) end
                     from jsonb_array_elements(c.precios -> 'lineas') l
                    where public.linea_es_de_grupo(l, g.grupo, g.erps, g.textos, g.nombres)),
                 'cambio', (
                   select jsonb_build_object('antes', k ->> 'antes', 'por', e.nombre, 'en', x.hecho_en)
                     from public.cotizaciones_cambios x
                     cross join lateral jsonb_array_elements(x.detalle -> 'cambios') k
                     left join public.equipo e on e.user_id = x.hecho_por
                    where x.cotizacion_id = p_id and x.tipo = 'medidas' and k ->> 'grupo' = g.grupo
                    order by x.id desc limit 1),
                 'opciones', (
                   select coalesce(jsonb_agg(jsonb_build_object(
                            'clave', o.clave, 'texto', o.texto, 'precio', o.precio) order by o.orden), '[]'::jsonb)
                     from public.opciones_de_medida(p_id, g.grupo) o))
               order by g.grupo like 'agregado:%', g.orden), '[]'::jsonb)
          from public.grupos_de_cotizacion(p_id) g
         where g.pendiente or g.confirmada
            or g.grupo = 'extension'
            or (g.valor <> '"consultar"'::jsonb
                -- con una sola medida posible no hay nada que elegir
                and exists (select 1 from public.opciones_de_medida(p_id, g.grupo) o
                             where o.clave is distinct from g.valor #>> '{}'
                                or g.opcional)))
    end);
end;
$$;

-- 6. Guardar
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
    raise exception 'Solo el equipo del panel puede cambiar una cotización' using errcode = '42501';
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
    raise exception 'No hay cambios para guardar.';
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
      raise exception 'Con estos cambios el tope de cortesías baja a S/ % y ya se usaron S/ %. Quita una cortesía primero.',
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

-- 7. Descargar el PDF desde el panel. Lleva el documento completo del cliente, así que queda anotado
alter table public.cotizaciones_accesos drop constraint if exists cotizaciones_accesos_accion_check;
alter table public.cotizaciones_accesos add constraint cotizaciones_accesos_accion_check
  check (accion in ('ver_documento', 'descargar_pdf'));

create or replace function public.cotizacion_pdf_panel(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_precios jsonb;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede descargar el PDF' using errcode = '42501';
  end if;
  select q.precios into v_precios from public.cotizaciones q where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  insert into public.cotizaciones_accesos (cotizacion_id, user_id, accion)
  values (p_id, auth.uid(), 'descargar_pdf');
  return public.datos_pdf(p_id, v_precios);
end;
$$;

-- 8. Permisos: la primera es interna y la segunda solo la usa el panel
revoke execute on function public.grupos_de_cotizacion(uuid) from public, anon, authenticated;
revoke execute on function public.cotizacion_pdf_panel(uuid) from public, anon;
grant execute on function public.cotizacion_pdf_panel(uuid) to authenticated;