-- 1. Quien pidió la publicación
alter table public.publicaciones
  add column if not exists pedida_por uuid;

-- 2. Versión del catálogo
create or replace function public.version_catalogo()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(h.id), 0) from public.catalogo_historial h;
$$;

revoke execute on function public.version_catalogo() from public;
grant execute on function public.version_catalogo() to anon, authenticated, service_role;

-- 3. Pedir la compilacion a Github
create or replace function public.pedir_compilacion()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token     text;
  v_solicitud bigint;
begin
  select s.decrypted_secret into v_token
  from vault.decrypted_secrets s
  where s.name = 'github_publicar';
  if v_token is null then
    raise exception 'Falta el secreto github_publicar en Vault';
  end if;

  select net.http_post(
    url := 'https://api.github.com/repos/guirose/guirose-web/actions/workflows/pages.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'guirose-supabase'
    ),
    body := '{"ref": "main"}'::jsonb,
    timeout_milliseconds := 30000
  ) into v_solicitud;

  return v_solicitud;
end;
$$;

revoke execute on function public.pedir_compilacion() from public, anon, authenticated;

-- 4. La revisión automática de 018, sin cambios de comportamiento
create or replace function public.publicar_si_hay_cambios()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ultimo    bigint;
  v_fecha     timestamptz;
  v_hasta     bigint;
  v_solicitud bigint;
begin
  update public.publicaciones p
  set estado = r.status_code
  from net._http_response r
  where r.id = p.solicitud
  and p.estado is null;

  select h.id, h.fecha into v_ultimo, v_fecha
  from public.catalogo_historial h
  order by h.id desc
  limit 1;
  if v_ultimo is null then
    return;
  end if;

  select coalesce(max(p.hasta), 0) into v_hasta
  from public.publicaciones p
  where p.estado between 200 and 299
  or (p.estado is null and p.pedida_en > now() - interval '30 minutes');
  if v_ultimo <= v_hasta then
    return;
  end if;

  if v_fecha > now() - interval '5 minutes' then
    return;
  end if;

  v_solicitud := public.pedir_compilacion();

  insert into public.publicaciones (hasta, solicitud) values (v_ultimo, v_solicitud);
end;
$$;

revoke execute on function public.publicar_si_hay_cambios() from public, anon, authenticated;

-- 5. Estado de la última publicación pedida
create or replace function public.estado_publicacion()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ultima jsonb;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede ver el estado de la publicación'
      using errcode = '42501';
  end if;

  update public.publicaciones p
  set estado = r.status_code
  from net._http_response r
  where r.id = p.solicitud
  and p.estado is null;

  select jsonb_build_object(
    'id', x.id,
    'hasta', x.hasta,
    'estado', x.estado,
    'pedida_en', x.pedida_en
  ) into v_ultima
  from (
    select p.id, p.hasta, p.estado, p.pedida_en
    from public.publicaciones p
    order by p.id desc
    limit 1
  ) x;

  return jsonb_build_object(
    'version_base', public.version_catalogo(),
    'ultima', v_ultima,
    'ahora', now()
  );
end;
$$;

revoke execute on function public.estado_publicacion() from public, anon;
grant execute on function public.estado_publicacion() to authenticated;

-- 6. Publicar
create or replace function public.publicar_ahora()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ultimo    bigint;
  v_solicitud bigint;
  v_id        bigint;
  v_pedida    timestamptz;
begin
  if not public.es_equipo() then
    raise exception 'Solo el equipo del panel puede publicar'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from public.publicaciones p
    where p.pedida_en > now() - interval '3 minutes'
  ) then
    raise exception 'Ya se pidió una publicación hace un momento. Espera unos minutos.';
  end if;

  v_ultimo := public.version_catalogo();
  v_solicitud := public.pedir_compilacion();

  insert into public.publicaciones (hasta, solicitud, pedida_por)
  values (v_ultimo, v_solicitud, auth.uid())
  returning id, pedida_en into v_id, v_pedida;

  return jsonb_build_object('id', v_id, 'pedida_en', v_pedida);
end;
$$;

revoke execute on function public.publicar_ahora() from public, anon;
grant execute on function public.publicar_ahora() to authenticated;