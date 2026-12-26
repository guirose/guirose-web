-- 1. Permiso para subir

drop policy if exists "El equipo sube fotos de accesorios" on storage.objects;
create policy "El equipo sube fotos de accesorios" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'catalogo'
    and (select public.es_equipo())
    and name ~ '^accesorios/accesorio-[0-9]+-[a-f0-9]{12}\.(webp|png)$'
  );

-- 2. PDF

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
                 || case when x.foto is not null
                         then jsonb_build_object('foto', x.foto) else '{}'::jsonb end
                 -- lo incluido se guarda sin su sistema, y las cotizaciones anteriores tenían la
                 -- hélice en "otros": se les pone el sistema que tiene hoy su accesorio
                 || case when l ->> 'seccion' in ('incluido', 'otros')
                         then jsonb_build_object('sistema', coalesce(x.sistema, 'otros'))
                         else '{}'::jsonb end
                 order by n), '[]'::jsonb)
          from jsonb_array_elements(c.precios -> 'lineas') with ordinality t(l, n)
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
$function$;

-- los mismos permisos de siempre
revoke execute on function public.cotizacion_pdf(uuid) from public;
grant execute on function public.cotizacion_pdf(uuid) to anon, authenticated;