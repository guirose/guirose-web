select cron.schedule(
  'kommo-revision',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://bwjsaeofxmfjagwqsuce.supabase.co/functions/v1/enviar-a-kommo',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-guirose-secreto', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'kommo_webhook_secreto'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
  where exists (
    select 1 from public.cotizaciones
    where kommo_estado <> 'enviado'
      and kommo_intentos < 5
  )
  or exists (
    select 1
      from public.cotizaciones_cambios y
      join public.cotizaciones q on q.id = y.cotizacion_id and q.kommo_lead_id is not null
     where y.kommo_intentos < 5
       and (y.kommo_estado = 'pendiente'
            or (y.kommo_estado = 'error'
                and y.kommo_intento_en < now() - make_interval(mins => 5 * y.kommo_intentos))
            or (y.kommo_estado = 'procesando'
                and y.kommo_intento_en < now() - interval '3 minutes'))
  );
  $$
);

select jobname, schedule, active,
       command like '%cotizaciones_cambios%' as mira_cambios
  from cron.job
 where jobname = 'kommo-revision';