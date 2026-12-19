-- 1. Quién y cuándo marcó una cotización como atendida (estado 'cerrada')
alter table public.cotizaciones
  add column if not exists atendida_por uuid references auth.users (id) on delete set null,
  add column if not exists atendida_en  timestamptz;

-- 2. Registro de quién mostró un documento (DNI, RUC o CE) completo
create table if not exists public.cotizaciones_accesos (
  id            bigint generated always as identity primary key,
  cotizacion_id uuid not null references public.cotizaciones (id) on delete cascade,
  user_id       uuid references auth.users (id) on delete set null,
  accion        text not null check (accion in ('ver_documento')),
  creado_en     timestamptz not null default now()
);
alter table public.cotizaciones_accesos enable row level security;
revoke all on public.cotizaciones_accesos from public, anon, authenticated;

-- 3. La lista: sin documento ni correo, las más nuevas primero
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
               coalesce((c.seleccion ->> 'extConsultar')::boolean, false) as por_confirmar,
               c.estado,
               c.kommo_estado,
               c.kommo_lead_id,
               c.kommo_intentos
          from public.cotizaciones c
         order by c.creada_en desc
         limit least(greatest(coalesce(p_limite, 300), 1), 1000)
      ) x);
end;
$$;

-- 4. El detalle: el documento sale tapado (solo las 3 últimas cifras o letras)
create or replace function public.cotizacion_panel(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
  v_atendio text;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver las cotizaciones' using errcode = '42501';
  end if;
  select * into c from public.cotizaciones q where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  select e.nombre into v_atendio from public.equipo e where e.user_id = c.atendida_por;

  return jsonb_build_object(
    'id', c.id,
    'codigo', 'GR-' || upper(left(c.id::text, 6)),
    'creada_en', c.creada_en,
    'estado', c.estado,
    'atendida_por', v_atendio,
    'atendida_en', c.atendida_en,
    'nombre', c.nombre,
    'apellidos', c.apellidos,
    'celular', c.celular,
    'correo', c.correo,
    'tipo_documento', c.tipo_documento,
    'documento_tapado', repeat('*', greatest(length(c.documento) - 3, 0)) || right(c.documento, 3),
    'ciudad_puerto', c.ciudad_puerto,
    'comentario', c.comentario,
    'tipo_motor', c.tipo_motor,
    'modelo', c.modelo,
    'seleccion', c.seleccion,
    'sin_equipamiento', c.sin_equipamiento,
    'precios', case when c.precios is null or c.precios ? 'error' then null else c.precios end,
    'empresa', case when c.cotiza_como_empresa then jsonb_build_object(
        'razon_social', c.empresa_razon_social,
        'ruc', c.empresa_ruc,
        'telefono', c.empresa_telefono,
        'direccion', c.empresa_direccion,
        'distrito', c.empresa_distrito,
        'provincia', c.empresa_provincia,
        'departamento', c.empresa_departamento) end,
    'kommo', jsonb_build_object(
        'estado', c.kommo_estado,
        'lead', c.kommo_lead_id,
        'intentos', c.kommo_intentos,
        'enviada_en', c.kommo_enviado_en,
        'error', c.kommo_error));
end;
$$;

-- 5. Mostrar el documento completo: queda anotado quién lo pidió
create or replace function public.cotizacion_documento(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc text;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver las cotizaciones' using errcode = '42501';
  end if;
  select q.documento into v_doc from public.cotizaciones q where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  insert into public.cotizaciones_accesos (cotizacion_id, user_id, accion)
  values (p_id, auth.uid(), 'ver_documento');
  return v_doc;
end;
$$;

-- 6. Marcar como atendida (estado 'cerrada') o volver a nueva
create or replace function public.cotizacion_estado(p_id uuid, p_estado text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede cambiar el estado' using errcode = '42501';
  end if;
  if p_estado not in ('nueva', 'cerrada') then
    raise exception 'Ese estado no se puede poner desde el panel.';
  end if;
  update public.cotizaciones q
     set estado       = p_estado,
         atendida_por = case when p_estado = 'cerrada' then auth.uid() end,
         atendida_en  = case when p_estado = 'cerrada' then now() end
   where q.id = p_id;
  if not found then
    raise exception 'Esa cotización no existe.';
  end if;
  select e.nombre into v_nombre from public.equipo e where e.user_id = auth.uid();
  return jsonb_build_object(
    'estado', p_estado,
    'atendida_por', case when p_estado = 'cerrada' then v_nombre end,
    'atendida_en', case when p_estado = 'cerrada' then now() end);
end;
$$;

-- 7. Permisos: solo cuentas con sesión
revoke execute on function public.cotizaciones_panel(integer)   from public, anon;
revoke execute on function public.cotizacion_panel(uuid)        from public, anon;
revoke execute on function public.cotizacion_documento(uuid)    from public, anon;
revoke execute on function public.cotizacion_estado(uuid, text) from public, anon;
grant execute on function public.cotizaciones_panel(integer)   to authenticated;
grant execute on function public.cotizacion_panel(uuid)        to authenticated;
grant execute on function public.cotizacion_documento(uuid)    to authenticated;
grant execute on function public.cotizacion_estado(uuid, text) to authenticated;