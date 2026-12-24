-- 1. Los sistemas

alter table public.familias drop constraint if exists familias_sistema_check;
alter table public.familias
  add constraint familias_sistema_check
  check (sistema in ('propulsion', 'control', 'electrico', 'alimentacion'));

update public.familias set sistema = 'propulsion'
 where familia in ('helice', 'flo-torq') and sistema is distinct from 'propulsion';

update public.familias set sistema = 'control', orden = 80
 where familia = 'manguera-corrugada' and sistema is distinct from 'control';

-- 2. El cálculo: solo cambia el orden de los sistemas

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
    '{"motor":0,"propulsion":1,"control":2,"electrico":3,"alimentacion":4,"otros":5,"incluido":6}';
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
           -- por pie: "Manguera de combustible 3/8″ (por pie)", con los pies en la cantidad
           case when pp.si
                then public.texto_accesorio(a.nombre, a.descripcion, a.marca, a.variante, null)
                     || ' (por pie)'
                else public.texto_accesorio(a.nombre, a.descripcion, a.marca, a.variante, a.pies)
           end as texto,
           case when pp.si then a.pies else 1 end as largo,
           coalesce(f.sistema, 'otros') as seccion, coalesce(f.orden, 100) as forden,
           public.clave_accesorio(a.descripcion) as clave,
           case when pp.si then round(p.precio / a.pies, 2) else p.precio end as precio,
           count(*) filter (where ma.categoria = 'opcional' and ma.grupo is not null)
             over (partition by ma.grupo) as n_elige
      from public.modelo_accesorios ma
      join public.accesorios a on a.id = ma.accesorio_id and a.activo
      left join public.familias f on f.familia = a.familia
      left join public.precios p on p.accesorio_id = a.id
     -- lo incluido no lleva precio: se muestra con su largo, como siempre
     cross join lateral (select a.por_pie and ma.categoria <> 'incluido' as si) pp
     where ma.modelo_id = v_modelo.id
  loop
    v_cant := null;
    if r.categoria = 'incluido' then
      v_lineas := v_lineas || jsonb_build_object(
        'seccion', 'incluido', 'erp_id', r.erp_id, 'nombre', r.texto,
        'cantidad', r.cant, 'precio', null, 'importe', null, 'estado', 'incluido',
        'o2', r.forden, 'o3', r.orden);
      continue;
    elsif r.categoria = 'opcional' and r.grupo is not null and r.n_elige >= 2 then
      -- el cliente elige una sola opción del grupo: se lee en "medidas" (solo cabe un valor por grupo)
      if v_medidas ->> r.grupo = r.clave then v_cant := r.cant; end if;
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
        'cantidad', trim_scale(v_cant * r.largo), 'precio', r.precio,
        'importe', round(r.precio * v_cant * r.largo, 2),
        'estado', case when r.precio is null then 'sin_precio' else 'ok' end,
        'o2', r.forden, 'o3', r.orden);
    end if;
  end loop;

  -- los grupos que quedan por confirmar: nunca se omiten en silencio
  for g in
    select ma.grupo,
           min(ma.orden) as orden,
           max(coalesce(ma.cantidad, 1)) as cant,
           (array_agg(coalesce(a.nombre, a.descripcion) order by ma.orden))[1] as texto,
           (array_agg(coalesce(f.sistema, 'otros') order by ma.orden))[1] as seccion,
           (array_agg(coalesce(f.orden, 100) order by ma.orden))[1] as forden,
           count(*) as n, count(p.precio) as con_precio,
           count(*) filter (where ma.categoria = 'medida') as n_med,
           count(*) filter (where ma.categoria = 'opcional') as n_opc,
           min(p.precio) as pmin, max(p.precio) as pmax
      from public.modelo_accesorios ma
      join public.accesorios a on a.id = ma.accesorio_id and a.activo
      left join public.familias f on f.familia = a.familia
      left join public.precios p on p.accesorio_id = a.id
     where ma.modelo_id = v_modelo.id
       and case
             when ma.categoria = 'medida' and ma.grupo = 'extension' then v_ext_no_se
             -- marcó "No estoy seguro", no llegó nada o llegó una opción que este modelo ya no tiene
             when ma.categoria = 'medida'
               or (ma.categoria = 'opcional' and ma.grupo is not null
                   and coalesce(v_medidas ->> ma.grupo, 'sin') <> 'sin')
             then not exists (
               select 1
                 from public.modelo_accesorios o
                 join public.accesorios b on b.id = o.accesorio_id and b.activo
                where o.modelo_id = v_modelo.id
                  and o.grupo = ma.grupo
                  and public.clave_accesorio(b.descripcion) = v_medidas ->> ma.grupo)
             else false
           end
     group by ma.grupo
  loop
    if g.n_med = 0 then
      -- opcional con opciones: no suma precio, queda por confirmar (con una sola opción no hay qué elegir)
      if g.n_opc >= 2 then
        v_pend := v_pend + 1;
        v_lineas := v_lineas || jsonb_build_object(
          'seccion', g.seccion, 'erp_id', null, 'nombre', g.texto || ' (por confirmar)',
          'cantidad', null, 'precio', null, 'importe', null,
          'estado', 'a_confirmar', 'o2', g.forden, 'o3', g.orden);
      end if;
    elsif g.grupo <> 'extension' and g.con_precio = g.n and g.pmin = g.pmax then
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

-- 3. El PDF: cada accesorio con su sistema

create or replace function public.cotizacion_pdf(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  c         record;
  v_equipo  boolean := public.es_equipo();
  v_visible boolean;
  v_prueba  boolean;
  v_dias    integer;
  v_foto_motor text;
begin
  select q.id, q.creada_en, q.nombre, q.apellidos, q.celular, q.tipo_documento, q.documento,
         q.ciudad_puerto, q.cotiza_como_empresa, q.empresa_razon_social, q.empresa_ruc,
         q.tipo_motor, q.modelo, q.precios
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

  select coalesce((select a.valor = 'true'::jsonb from public.ajustes a
                    where a.clave = 'precios_de_prueba'), true)
    into v_prueba;

  select coalesce((select (a.valor #>> '{}')::integer from public.ajustes a
                    where a.clave = 'dias_validez'), 7)
    into v_dias;


  select coalesce(m.foto, case m.mando when 'popero' then mo.foto_popero
                                       else mo.foto_remoto end)
    into v_foto_motor
    from public.modelos m
    join public.motores mo on mo.id = m.motor_id
   where m.codigo = c.modelo
     and mo.tipo = c.tipo_motor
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
    'precios', case
      when c.precios is null or c.precios ? 'error' then null
      else jsonb_set(c.precios, '{lineas}', (
        select coalesce(jsonb_agg(
                 (l - 'erp_id')
                 || coalesce((select jsonb_build_object('foto', a.foto)
                                from public.accesorios a
                               where a.erp_id = l ->> 'erp_id'
                                 and a.foto is not null
                               limit 1), '{}'::jsonb)
                 -- lo incluido se guarda sin su sistema, y las cotizaciones anteriores tenían la
                 -- hélice en "otros": se busca por el código del ERP y, si no tiene, por su nombre
                 || case when l ->> 'seccion' in ('incluido', 'otros') then
                      jsonb_build_object('sistema', coalesce(
                        (select f.sistema
                           from public.accesorios a
                           join public.familias f on f.familia = a.familia
                          where a.erp_id = l ->> 'erp_id'
                             or (l ->> 'erp_id' is null
                                 and (public.texto_accesorio(a.nombre, a.descripcion, a.marca,
                                                             a.variante, a.pies) = l ->> 'nombre'
                                      -- "Hélice de aluminio (medida por confirmar)"
                                      or a.nombre = regexp_replace(l ->> 'nombre',
                                                      ' \([^()]*por confirmar\)$', '')))
                          order by a.activo desc, a.id
                          limit 1), 'otros'))
                    else '{}'::jsonb end
               ), '[]'::jsonb)
          from jsonb_array_elements(c.precios -> 'lineas') l))
    end);
end;
$function$;

-- los mismos permisos de siempre
revoke execute on function public.cotizacion_pdf(uuid) from public;
grant execute on function public.cotizacion_pdf(uuid) to anon, authenticated;