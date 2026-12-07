-- 1. Carpeta pública en supabase storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', true, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- 2. La ruta de uan foto no puede salirse de la carpeta
alter table public.motores drop constraint if exists motores_foto_sin_subir_carpetas;
alter table public.motores
  add constraint motores_foto_sin_subir_carpetas
  check (foto is null or (foto !~ '\.\.' and foto ~ '^(motores|accesorios)/'));

alter table public.modelos drop constraint if exists modelos_foto_sin_subir_carpetas;
alter table public.modelos
  add constraint modelos_foto_sin_subir_carpetas
  check (foto is null or (foto !~ '\.\.' and foto ~ '^(motores|accesorios)/'));

alter table public.accesorios drop constraint if exists accesorios_foto_sin_subir_carpetas;
alter table public.accesorios
  add constraint accesorios_foto_sin_subir_carpetas
  check (foto is null or (foto !~ '\.\.' and foto ~ '^(motores|accesorios)/'));

-- 3. Comprobacion
select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'catalogo';

select conrelid::regclass as tabla, conname
from pg_constraint
where conname like '%_foto_sin_subir_carpetas'
order by 1;