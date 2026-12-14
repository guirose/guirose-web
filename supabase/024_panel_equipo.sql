-- 1. Tabla del equipo
create table public.equipo (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  nombre        text not null check (char_length(btrim(nombre)) between 2 and 60),
  rol           text not null check (rol in ('admin', 'ventas')),
  activo        boolean not null default true,
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

comment on table public.equipo is
  'Cuentas que pueden entrar al panel del catálogo. admin = todo + manejar cuentas; ventas = todo el catálogo.';

alter table public.equipo enable row level security;

-- Supabase da permisos por defecto a las tablas nuevas, solo se dan los necesarios
revoke all on public.equipo from public, anon, authenticated, service_role;
grant select, insert, update on public.equipo to authenticated;   -- sin delete: las cuentas se desactivan
grant select, insert, update on public.equipo to service_role;    -- para la función que creará cuentas

create trigger equipo_actualizado
  before update on public.equipo
  for each row execute function public.tocar_actualizado_en();

-- 2. Funciones
create function public.es_equipo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
     and exists (
       select 1
         from public.equipo e
        where e.user_id = (select auth.uid())
          and e.activo
     );
$$;

create function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
     and exists (
       select 1
         from public.equipo e
        where e.user_id = (select auth.uid())
          and e.activo
          and e.rol = 'admin'
     );
$$;

revoke execute on function public.es_equipo() from public, anon;
revoke execute on function public.es_admin()  from public, anon;
grant  execute on function public.es_equipo() to authenticated;
grant  execute on function public.es_admin()  to authenticated;

-- 3. Políticas de la tabla `equipo`
create policy "Ver mi cuenta o, si soy admin, todas"
  on public.equipo for select to authenticated
  using (user_id = (select auth.uid()) or (select public.es_admin()));

create policy "El admin agrega cuentas"
  on public.equipo for insert to authenticated
  with check ((select public.es_admin()));

create policy "El admin edita cuentas"
  on public.equipo for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

-- 4. Proteger la tabla: siempre debe quedar un administrador activo
create function public.equipo_proteger()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id then
    raise exception 'No se puede cambiar la cuenta de una fila del equipo';
  end if;

  if old.rol = 'admin' and old.activo
     and (new.rol <> 'admin' or not new.activo)
     and not exists (
       select 1 from public.equipo e
        where e.user_id <> old.user_id and e.rol = 'admin' and e.activo
     )
  then
    raise exception 'Debe quedar al menos un administrador activo';
  end if;

  return new;
end;
$$;

revoke execute on function public.equipo_proteger() from public, anon, authenticated;

create trigger equipo_proteger
  before update on public.equipo
  for each row execute function public.equipo_proteger();

-- 5. Permisos del equipo sobre el catálogo
grant select, insert, update on
  public.motores,
  public.modelos,
  public.accesorios,
  public.familias,
  public.usos,
  public.modelo_usos,
  public.modelo_accesorios
to authenticated;

grant select on public.catalogo_historial to authenticated;

-- 6. Políticas del equipo sobre el catálogo
create policy "El equipo administra el catalogo" on public.motores
  for all to authenticated
  using ((select public.es_equipo())) with check ((select public.es_equipo()));

create policy "El equipo administra el catalogo" on public.modelos
  for all to authenticated
  using ((select public.es_equipo())) with check ((select public.es_equipo()));

create policy "El equipo administra el catalogo" on public.accesorios
  for all to authenticated
  using ((select public.es_equipo())) with check ((select public.es_equipo()));

create policy "El equipo administra el catalogo" on public.familias
  for all to authenticated
  using ((select public.es_equipo())) with check ((select public.es_equipo()));

create policy "El equipo administra el catalogo" on public.usos
  for all to authenticated
  using ((select public.es_equipo())) with check ((select public.es_equipo()));

create policy "El equipo administra el catalogo" on public.modelo_usos
  for all to authenticated
  using ((select public.es_equipo())) with check ((select public.es_equipo()));

create policy "El equipo administra el catalogo" on public.modelo_accesorios
  for all to authenticated
  using ((select public.es_equipo())) with check ((select public.es_equipo()));

create policy "El equipo ve el historial" on public.catalogo_historial
  for select to authenticated
  using ((select public.es_equipo()));

-- 7. Que una cuenta que no es del equipo no vea erp_id ni notas internas

alter policy "Ver modelos ofrecidos" on public.modelos    to anon;
alter policy "Ver accesorios activos" on public.accesorios to anon;