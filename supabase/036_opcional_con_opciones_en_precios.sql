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
           p.precio,
           count(*) filter (where ma.categoria = 'opcional' and ma.grupo is not null)
             over (partition by ma.grupo) as n_elige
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
        'cantidad', v_cant, 'precio', r.precio, 'importe', r.precio * v_cant,
        'estado', case when r.precio is null then 'sin_precio' else 'ok' end,
        'o2', r.forden, 'o3', r.orden);
    end if;
  end loop;

  -- los grupos donde el cliente marcó "No estoy seguro" (medidas y opcionales con opciones)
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
       and ((ma.categoria = 'medida'
             and ((ma.grupo <> 'extension' and v_medidas ->> ma.grupo = 'consultar')
               or (ma.grupo = 'extension' and v_ext_no_se)))
         or (ma.categoria = 'opcional' and ma.grupo is not null
             and v_medidas ->> ma.grupo = 'consultar'))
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