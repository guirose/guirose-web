select public.guardar_precios(
  (select coalesce(jsonb_agg(jsonb_build_object(
            'modelo_id', m.id,
            'precio', mo.hp * 420 + (m.id % 7) * 150,
            'stock', (m.id * 3) % 5)), '[]'::jsonb)
     from public.modelos m
     join public.motores mo on mo.id = m.motor_id
    where m.activo)
  ||
  (select coalesce(jsonb_agg(jsonb_build_object(
            'accesorio_id', a.id,
            'precio', case
                        when a.familia = 'helice' and a.material = 'acero-inox' then 3200
                        when a.familia = 'helice' then 900
                        when a.pies is not null then round(60 + a.pies * 6)
                        else 40 + (a.id * 73) % 900
                      end,
            'stock', (a.id * 7) % 12)), '[]'::jsonb)
     from public.accesorios a
    where a.activo and a.erp_id is not null),
  'prueba',
  'Precios de prueba (inventados)');