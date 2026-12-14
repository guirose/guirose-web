-- 1. Marca "sin equipamiento"
alter table public.modelos
  add column sin_equipamiento boolean not null
default false;

comment on column
public.modelos.sin_equipamiento is
  'Ventas confirmó que este modelo se ofrece sin accesorios, el asesor los cotiza aparte.';

-- 2. Regla "listo para la web"
create function public.modelo_faltantes(m public.modelos)
returns text[]
language sql
stable
set search_path = ''
as $$
  select array_remove(array[
    case when nullif(btrim(m.erp_id), '') is null
         then 'código ERP' end,
    case when m.peso_kg is null
         then 'peso' end,
    case when not exists (
           select 1
             from public.modelo_usos mu
             join public.usos u on u.id = mu.uso_id
            where mu.modelo_id = m.id and mu.nivel = 'recomendado' and u.activo)
         then 'un uso recomendado' end,
    case when not m.sin_equipamiento
          and not exists (select 1 from public.modelo_accesorios ma where ma.modelo_id = m.id)
         then 'equipamiento (o marcar «sin equipamiento»)' end
  ], null);
$$;

revoke execute on function public.modelo_faltantes(public.modelos) from public, anon;
grant  execute on function public.modelo_faltantes(public.modelos) to authenticated;

create function public.modelos_listo_para_web()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_faltan text[];
begin
  if new.ofrecido and (tg_op = 'INSERT' or not old.ofrecido) then
    v_faltan := public.modelo_faltantes(new);
    if cardinality(v_faltan) > 0 then
      raise exception 'No se puede ofrecer % todavía. Falta: %',
        new.codigo, array_to_string(v_faltan, ', ');
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.modelos_listo_para_web() from public, anon, authenticated;

create trigger modelos_listo_para_web
  before insert or update on public.modelos
  for each row execute function public.modelos_listo_para_web();

-- 3. Vista para el panel
create view public.modelos_estado
with (security_invoker = true)
as
  select m.id,
         public.modelo_faltantes(m) as faltan,
         cardinality(public.modelo_faltantes(m)) = 0 as listo
    from public.modelos m;

revoke all on public.modelos_estado from public, anon, authenticated, service_role;
grant select on public.modelos_estado to authenticated;

-- 4. Borrar solo lo que nadie uso
create function public.modelos_proteger_borrado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.ofrecido then
    raise exception 'No se puede eliminar % mientras se ofrece. Deja de ofrecerlo primero.', old.codigo;
  end if;

  if exists (
    select 1
      from public.cotizaciones c
      join public.motores mo on mo.tipo = c.tipo_motor
     where mo.id = old.motor_id
       and c.modelo = old.codigo
  ) then
    raise exception 'No se puede eliminar % porque ya fue cotizado. Archívalo.', old.codigo;
  end if;

  return old;
end;
$$;

revoke execute on function public.modelos_proteger_borrado() from public, anon, authenticated;

create trigger modelos_proteger_borrado
  before delete on public.modelos
  for each row execute function public.modelos_proteger_borrado();

grant delete on
  public.modelos,
  public.accesorios,
  public.motores,
  public.modelo_accesorios,
  public.modelo_usos
to authenticated;