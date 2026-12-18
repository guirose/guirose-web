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

  -- foto del motor: la del modelo si la tiene, si no la del motor
  select coalesce(m.foto, mo.foto)
    into v_foto_motor
    from public.modelos m
    join public.motores mo on mo.id = m.motor_id
   where m.codigo = c.modelo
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
               ), '[]'::jsonb)
          from jsonb_array_elements(c.precios -> 'lineas') l))
    end);
end;
$function$;