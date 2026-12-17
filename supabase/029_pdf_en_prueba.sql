-- 1. Ajuste nuevo: los precios cargados son de prueba (true) o reales (false)
insert into public.ajustes (clave, valor) values
  ('precios_de_prueba', 'true'::jsonb)
on conflict (clave) do nothing;

-- 2. Lo que la web necesita saber antes de enviar: si muestra el PDF
create or replace function public.modo_cotizacion()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pdf', coalesce((select a.valor = 'true'::jsonb from public.ajustes a
                      where a.clave = 'precios_visibles'), false),
    'prueba', coalesce((select a.valor = 'true'::jsonb from public.ajustes a
                         where a.clave = 'precios_de_prueba'), true));
$$;

revoke execute on function public.modo_cotizacion() from public;
grant execute on function public.modo_cotizacion() to anon, authenticated;

-- 3. El PDF del cliente: suma el celular y la marca de prueba propia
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
  v_prueba  boolean;
  v_dias    integer;
begin
  select q.id, q.creada_en, q.nombre, q.apellidos, q.celular, q.ciudad_puerto,
         q.cotiza_como_empresa, q.empresa_razon_social, q.tipo_motor, q.modelo, q.precios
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

  return jsonb_build_object(
    'visible', true,
    'prueba', (not v_visible) or v_prueba,
    'codigo', 'GR-' || upper(left(c.id::text, 6)),
    'creada_en', c.creada_en,
    'valida_hasta', c.creada_en + make_interval(days => v_dias),
    'cliente', trim(c.nombre || ' ' || coalesce(c.apellidos, '')),
    'celular', c.celular,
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

-- 4. Encender el PDF para la etapa de prueba
update public.ajustes
   set valor = 'true'::jsonb, actualizado_en = now()
 where clave = 'precios_visibles';