-- 1. La segunda foto
alter table public.motores add column if not exists foto_lancha text;
alter table public.modelos add column if not exists foto_lancha text;

-- 2. Qué rutas se aceptan en cada foto
-- Foto 1: solo PNG o WebP
alter table public.motores drop constraint if exists motores_foto_transparente;
alter table public.motores add constraint motores_foto_transparente
  check (foto is null or foto ~ '\.(png|webp)$');
alter table public.modelos drop constraint if exists modelos_foto_transparente;
alter table public.modelos add constraint modelos_foto_transparente
  check (foto is null or foto ~ '\.(png|webp)$');

-- Foto 2: JPG o WebP
alter table public.motores drop constraint if exists motores_foto_lancha_ruta;
alter table public.motores add constraint motores_foto_lancha_ruta
  check (foto_lancha is null
         or (foto_lancha ~ '^motores/[a-z0-9_-]+\.(webp|jpg|jpeg)$'
             and char_length(foto_lancha) <= 200));
alter table public.modelos drop constraint if exists modelos_foto_lancha_ruta;
alter table public.modelos add constraint modelos_foto_lancha_ruta
  check (foto_lancha is null
         or (foto_lancha ~ '^motores/[a-z0-9_-]+\.(webp|jpg|jpeg)$'
             and char_length(foto_lancha) <= 200));

-- 3. Permisos de la columna nueva: el visitante solo la lee
grant select (foto_lancha) on public.motores, public.modelos to anon, authenticated;
grant insert (foto_lancha), update (foto_lancha)
  on public.motores, public.modelos to authenticated;
grant select (foto_lancha), insert (foto_lancha), update (foto_lancha)
  on public.motores, public.modelos to service_role;

-- 4. Una foto solo se puede guardar si el archivo ya está en Storage
create or replace function public.fotos_existen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.foto is not null
     and (tg_op = 'INSERT' or new.foto is distinct from old.foto)
     and not exists (select 1 from storage.objects o
                      where o.bucket_id = 'catalogo' and o.name = new.foto) then
    raise exception 'La foto del motor no está subida. Vuelve a subirla.';
  end if;
  if new.foto_lancha is not null
     and (tg_op = 'INSERT' or new.foto_lancha is distinct from old.foto_lancha)
     and not exists (select 1 from storage.objects o
                      where o.bucket_id = 'catalogo' and o.name = new.foto_lancha) then
    raise exception 'La foto de la lancha no está subida. Vuelve a subirla.';
  end if;
  return new;
end;
$$;
revoke execute on function public.fotos_existen() from public, anon, authenticated;

drop trigger if exists fotos_existen on public.motores;
create trigger fotos_existen
  before insert or update on public.motores
  for each row execute function public.fotos_existen();
drop trigger if exists fotos_existen on public.modelos;
create trigger fotos_existen
  before insert or update on public.modelos
  for each row execute function public.fotos_existen();

-- 5. Los datos de la ficha no pueden quedar en blanco
alter table public.motores drop constraint if exists motores_datos_no_vacios;
alter table public.motores add constraint motores_datos_no_vacios
  check (char_length(btrim(descripcion)) >= 20
         and btrim(datos_tipo) <> '' and btrim(cilindros) <> ''
         and btrim(cilindrada) <> '' and btrim(rango_rpm) <> ''
         and btrim(relacion) <> ''
         and (valvulas is null or btrim(valvulas) <> '')
         and (aceite is null or btrim(aceite) <> ''));

-- 6. Una sola potencia activa por tipo y HP: la dirección /motores/4-tiempos/115-hp es única
create unique index if not exists motores_tipo_hp_activo_idx
  on public.motores (tipo, hp) where activo;

-- 7. Qué no se puede cambiar en una potencia
create or replace function public.motores_reglas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ofrecidos integer;
begin
  if new.tipo <> old.tipo
     and exists (select 1 from public.modelos m where m.motor_id = old.id) then
    raise exception 'No se puede cambiar el tipo de una potencia que ya tiene modelos';
  end if;

  if old.activo and not new.activo then
    select count(*) into v_ofrecidos
      from public.modelos m where m.motor_id = old.id and m.ofrecido;
    if v_ofrecidos > 0 then
      raise exception 'No se puede archivar: % de sus modelos está(n) en la web. Quítalos de la web primero.',
        v_ofrecidos;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.motores_reglas() from public, anon, authenticated;

drop trigger if exists motores_reglas on public.motores;
create trigger motores_reglas
  before update on public.motores
  for each row execute function public.motores_reglas();

-- 8. Un modelo no se puede mostrar en la web si su potencia está archivada
create or replace function public.modelos_potencia_activa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_activo boolean;
begin
  if new.ofrecido and (tg_op = 'INSERT' or not old.ofrecido) then
    -- "for share" evita que otra persona archive la potencia en este mismo momento
    select mo.activo into v_activo
      from public.motores mo where mo.id = new.motor_id for share;
    if not coalesce(v_activo, false) then
      raise exception 'No se puede mostrar % en la web: su potencia está archivada.', new.codigo;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.modelos_potencia_activa() from public, anon, authenticated;

drop trigger if exists modelos_potencia_activa on public.modelos;
create trigger modelos_potencia_activa
  before insert or update on public.modelos
  for each row execute function public.modelos_potencia_activa();

-- 9. Quién puede subir archivos
-- solo a la carpeta motores y con el nombre que arma el panel
-- No hay permiso para reemplazar, borrar ni listar archivos
drop policy if exists "El equipo sube fotos de motores" on storage.objects;
create policy "El equipo sube fotos de motores" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'catalogo'
    and (select public.es_equipo())
    and name ~ '^motores/(potencia|modelo)-[0-9]+-(motor-[a-f0-9]{12}\.(webp|png)|lancha-[a-f0-9]{12}\.(webp|jpg))$'
  );