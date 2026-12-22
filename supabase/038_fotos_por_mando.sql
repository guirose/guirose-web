begin;

-- 1. Dos fotos por cada mando de la potencia
alter table public.motores add column if not exists foto_popero   text;
alter table public.motores add column if not exists lancha_popero text;
alter table public.motores add column if not exists foto_remoto   text;
alter table public.motores add column if not exists lancha_remoto text;

-- 2. Qué rutas se aceptan
-- Foto 1 (el motor): PNG o WebP, porque necesita fondo transparente
alter table public.motores drop constraint if exists motores_fotos_mando_motor;
alter table public.motores add constraint motores_fotos_mando_motor
  check ((foto_popero is null
          or (foto_popero ~ '^motores/[a-z0-9_-]+\.(webp|png)$' and char_length(foto_popero) <= 200))
     and (foto_remoto is null
          or (foto_remoto ~ '^motores/[a-z0-9_-]+\.(webp|png)$' and char_length(foto_remoto) <= 200)));

-- Foto 2 (en la embarcación): JPG o WebP
alter table public.motores drop constraint if exists motores_fotos_mando_lancha;
alter table public.motores add constraint motores_fotos_mando_lancha
  check ((lancha_popero is null
          or (lancha_popero ~ '^motores/[a-z0-9_-]+\.(webp|jpg|jpeg)$' and char_length(lancha_popero) <= 200))
     and (lancha_remoto is null
          or (lancha_remoto ~ '^motores/[a-z0-9_-]+\.(webp|jpg|jpeg)$' and char_length(lancha_remoto) <= 200)));

-- 3. Permisos: el visitante solo las lee
grant select (foto_popero, lancha_popero, foto_remoto, lancha_remoto)
  on public.motores to anon, authenticated;
grant insert (foto_popero, lancha_popero, foto_remoto, lancha_remoto),
      update (foto_popero, lancha_popero, foto_remoto, lancha_remoto)
  on public.motores to authenticated;
grant select (foto_popero, lancha_popero, foto_remoto, lancha_remoto),
      insert (foto_popero, lancha_popero, foto_remoto, lancha_remoto),
      update (foto_popero, lancha_popero, foto_remoto, lancha_remoto)
  on public.motores to service_role;

-- 4. Una foto solo se puede guardar si el archivo ya está en Storage
-- La misma función sirve para motores y modelos: revisa las columnas de foto que tenga cada tabla
create or replace function public.fotos_existen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes   jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  v_despues jsonb := to_jsonb(new);
  v_columna text;
  v_ruta    text;
begin
  foreach v_columna in array array['foto', 'foto_lancha', 'foto_popero', 'lancha_popero',
                                   'foto_remoto', 'lancha_remoto'] loop
    v_ruta := v_despues ->> v_columna;
    if v_ruta is not null
       and v_ruta is distinct from (v_antes ->> v_columna)
       and not exists (select 1 from storage.objects o
                        where o.bucket_id = 'catalogo' and o.name = v_ruta) then
      raise exception '%', case
        when v_columna like '%lancha%' then 'La foto de la embarcación no está subida. Vuelve a subirla.'
        else 'La foto del motor no está subida. Vuelve a subirla.' end;
    end if;
  end loop;
  return new;
end;
$$;
revoke execute on function public.fotos_existen() from public, anon, authenticated;

-- 5. Pasar las fotos que ya tiene cada potencia a su mando
-- Solo si la potencia tiene un único mando: con dos no se sabe de cuál es la foto
update public.motores mo
   set foto_popero   = coalesce(mo.foto_popero, mo.foto),
       lancha_popero = coalesce(mo.lancha_popero, mo.foto_lancha)
 where (mo.foto is not null or mo.foto_lancha is not null)
   and exists (select 1 from public.modelos m where m.motor_id = mo.id and m.mando = 'popero')
   and not exists (select 1 from public.modelos m where m.motor_id = mo.id and m.mando = 'remoto');

update public.motores mo
   set foto_remoto   = coalesce(mo.foto_remoto, mo.foto),
       lancha_remoto = coalesce(mo.lancha_remoto, mo.foto_lancha)
 where (mo.foto is not null or mo.foto_lancha is not null)
   and exists (select 1 from public.modelos m where m.motor_id = mo.id and m.mando = 'remoto')
   and not exists (select 1 from public.modelos m where m.motor_id = mo.id and m.mando = 'popero');

-- 6. Un modelo ya no tiene foto propia en la embarcación: siempre usa la de su mando
alter table public.modelos drop constraint if exists modelos_sin_foto_lancha;
alter table public.modelos add constraint modelos_sin_foto_lancha
  check (foto_lancha is null);

comment on column public.motores.foto is
  'Ya no se usa: la reemplazan foto_popero y foto_remoto (SQL 038)';
comment on column public.motores.foto_lancha is
  'Ya no se usa: la reemplazan lancha_popero y lancha_remoto (SQL 038)';
comment on column public.modelos.foto_lancha is
  'Ya no se usa: la foto en la embarcación es la del mando (SQL 038)';

-- 7. El PDF recibe la foto del motor y la de cada accesorio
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

  -- foto del motor: la propia del modelo y, si no tiene, la de su mando
  -- El tipo importa: hay un 15MLH de 2 tiempos y otro de 4 tiempos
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
               ), '[]'::jsonb)
          from jsonb_array_elements(c.precios -> 'lineas') l))
    end);
end;
$function$;

commit;