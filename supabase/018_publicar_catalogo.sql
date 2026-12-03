-- 1. Registro de publicaciones pedidas
create table if not exists public.publicaciones (
  id        bigint generated always as identity primary key,
  hasta     bigint not null,
  solicitud bigint,
  estado    smallint,
  pedida_en timestamptz not null default now()
);

alter table public.publicaciones enable row level security;
revoke all on public.publicaciones from anon, authenticated;
grant select on public.publicaciones to service_role;

-- 2. revisión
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
  v_token     text;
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

  insert into public.publicaciones (hasta, solicitud) values (v_ultimo, v_solicitud);
end;
$$;

revoke execute on function public.publicar_si_hay_cambios() from public, anon, authenticated;

-- 3. el reloj actualiza cada 10 minutos
select cron.schedule(
  'publicar-catalogo',
  '*/10 * * * *',
  'select public.publicar_si_hay_cambios()'
);